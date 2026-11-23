import type { Express, Request, Response } from "express";
import JSZip from "jszip";
import { and, eq } from "drizzle-orm";
import { generations, products, projectPages, projects } from "../../drizzle/schema";
import { getDb } from "../db";
import { readStoredImage } from "../services/imageStorageService";
import { encodeForExport, type ExportType } from "../services/renderService";
import { FORMATS, isFormatKey } from "../../shared/formats";
import { registerExport } from "../services/studioService";

function parseType(value: unknown): ExportType {
  return value === "jpeg" || value === "jpg" ? "jpeg" : "png";
}

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 48);
}

async function loadGeneration(generationId: number) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível.");
  const rows = await db
    .select({
      generation: generations,
      project: projects,
      productName: products.name,
    })
    .from(generations)
    .innerJoin(projects, eq(generations.projectId, projects.id))
    .leftJoin(products, eq(projects.productId, products.id))
    .where(eq(generations.id, generationId))
    .limit(1);
  return rows[0] ?? null;
}

export function registerExportRoutes(app: Express) {
  app.get("/api/export/image", async (req: Request, res: Response) => {
    try {
      const generationId = Number(req.query.generationId);
      if (!Number.isInteger(generationId) || generationId <= 0) {
        res.status(400).json({ error: "generationId inválido" });
        return;
      }
      const type = parseType(req.query.type);
      const record = await loadGeneration(generationId);
      if (!record?.generation.generatedImageKey) {
        res.status(404).json({ error: "Arte não encontrada" });
        return;
      }
      const format = isFormatKey(record.project.format)
        ? FORMATS[record.project.format]
        : FORMATS.square;

      const source = await readStoredImage(record.generation.generatedImageKey);
      const output = await encodeForExport(source, format.width, format.height, type);

      await registerExport({
        projectId: record.project.id,
        generationId,
        pageNumber: record.generation.pageNumber,
        fileType: type,
        width: format.width,
        height: format.height,
      }).catch(() => undefined);

      const filename = `${slugify(record.productName ?? record.project.name)}-${format.key}-p${record.generation.pageNumber}-v${record.generation.version}.${type === "jpeg" ? "jpg" : "png"}`;
      res.setHeader("Content-Type", type === "jpeg" ? "image/jpeg" : "image/png");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.setHeader("Cache-Control", "no-store");
      res.send(output);
    } catch (error) {
      console.error("[export] falhou:", (error as Error).message);
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.get("/api/export/zip", async (req: Request, res: Response) => {
    try {
      const projectId = Number(req.query.projectId);
      if (!Number.isInteger(projectId) || projectId <= 0) {
        res.status(400).json({ error: "projectId inválido" });
        return;
      }
      const type = parseType(req.query.type);
      const db = await getDb();
      if (!db) throw new Error("Banco de dados indisponível.");

      const projectRows = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
      const project = projectRows[0];
      if (!project) {
        res.status(404).json({ error: "Projeto não encontrado" });
        return;
      }
      const format = isFormatKey(project.format) ? FORMATS[project.format] : FORMATS.square;

      const pages = await db
        .select({ page: projectPages, generation: generations })
        .from(projectPages)
        .leftJoin(generations, eq(projectPages.generationId, generations.id))
        .where(eq(projectPages.projectId, projectId))
        .orderBy(projectPages.pageNumber);

      const usable = pages.filter(item => item.generation?.generatedImageKey);
      if (!usable.length) {
        res.status(404).json({ error: "Nenhuma arte pronta para exportar" });
        return;
      }

      const zip = new JSZip();
      const extension = type === "jpeg" ? "jpg" : "png";
      for (const item of usable) {
        const source = await readStoredImage(item.generation!.generatedImageKey!);
        const output = await encodeForExport(source, format.width, format.height, type);
        zip.file(`pagina-${String(item.page.pageNumber).padStart(2, "0")}.${extension}`, output);
      }

      const buffer = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
      await registerExport({
        projectId,
        generationId: usable[0].generation?.id ?? null,
        pageNumber: null,
        fileType: type,
        width: format.width,
        height: format.height,
      }).catch(() => undefined);

      res.setHeader("Content-Type", "application/zip");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${slugify(project.name)}-${format.key}.zip"`,
      );
      res.setHeader("Cache-Control", "no-store");
      res.send(buffer);
    } catch (error) {
      console.error("[export zip] falhou:", (error as Error).message);
      res.status(500).json({ error: (error as Error).message });
    }
  });
}
