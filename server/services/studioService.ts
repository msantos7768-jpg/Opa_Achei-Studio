import { and, desc, eq, gte, sql } from "drizzle-orm";
import {
  FORMATS,
  STYLES,
  isFormatKey,
  isStyleKey,
  pickArchetype,
  type ArtFormat,
  type ArtStyle,
} from "../../shared/formats";
import {
  exports as exportsTable,
  generations,
  products,
  projectPages,
  projects,
  type BrandSettings,
  type Product,
  type Project,
} from "../../drizzle/schema";
import { getDb } from "../db";
import { getBrandSettings } from "./brandService";
import { planCarousel } from "./carouselPlannerService";
import { editArtwork } from "./imageEditingService";
import { activeProviderId, generateArtwork } from "./imageGenerationService";
import { signedUrlForModel } from "./imageStorageService";
import { analyzeProductImage, parseStoredAnalysis } from "./productAnalysisService";
import { buildEditPrompt, buildGenerationPrompt, type PagePlan } from "./promptBuilderService";
import { normalizeToFormat } from "./renderService";
import { saveGeneratedImage } from "./imageStorageService";

export const MAX_PAGES = 10;
export const MIN_CAROUSEL_PAGES = 2;
export const DAILY_GENERATION_LIMIT = 80;

const runningProjects = new Set<number>();

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível neste ambiente.");
  return db;
}

export async function getProductById(id: number): Promise<Product | null> {
  const db = await requireDb();
  const rows = await db.select().from(products).where(eq(products.id, id)).limit(1);
  return rows[0] ?? null;
}

async function assertBudget(extra: number) {
  const db = await requireDb();
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [row] = await db
    .select({ total: sql<number>`count(*)` })
    .from(generations)
    .where(gte(generations.createdAt, since));
  const used = Number(row?.total ?? 0);
  if (used + extra > DAILY_GENERATION_LIMIT) {
    throw new Error(
      `Limite de segurança de gerações atingido (${DAILY_GENERATION_LIMIT} em 24 h). Tente novamente mais tarde.`,
    );
  }
}

function resolveFormat(key: string): ArtFormat {
  if (!isFormatKey(key)) throw new Error("Formato inválido.");
  return FORMATS[key];
}

function resolveStyle(key: string): ArtStyle {
  if (!isStyleKey(key)) throw new Error("Estilo inválido.");
  return STYLES[key];
}

async function ensureAnalysis(product: Product): Promise<Product> {
  if (parseStoredAnalysis(product.analysis)) return product;
  const analysis = await analyzeProductImage({
    imageKey: product.imageKey,
    productName: product.name,
    description: product.description,
    features: product.features,
  });
  if (!analysis) return product;
  const db = await requireDb();
  const payload = JSON.stringify(analysis);
  await db
    .update(products)
    .set({ analysis: payload, category: product.category ?? analysis.category })
    .where(eq(products.id, product.id));
  return { ...product, analysis: payload, category: product.category ?? analysis.category };
}

type PageGenerationArgs = {
  project: Project;
  product: Product;
  brand: BrandSettings;
  format: ArtFormat;
  style: ArtStyle;
  plan: PagePlan;
  pagesCount: number;
  variant: number;
  previousImageKey?: string | null;
  previousNote?: string | null;
  command?: string | null;
  baseGeneration?: { id: number; generatedImageKey: string } | null;
};

async function storePage(args: {
  projectId: number;
  plan: PagePlan;
  generationId: number;
  imageKey: string;
  imageUrl: string;
  status: string;
}) {
  const db = await requireDb();
  const existing = await db
    .select()
    .from(projectPages)
    .where(and(eq(projectPages.projectId, args.projectId), eq(projectPages.pageNumber, args.plan.pageNumber)))
    .limit(1);

  const values = {
    projectId: args.projectId,
    pageNumber: args.plan.pageNumber,
    generationId: args.generationId,
    imageKey: args.imageKey,
    imageUrl: args.imageUrl,
    role: args.plan.role,
    headline: args.plan.headline.slice(0, 240),
    planJson: JSON.stringify(args.plan),
    status: args.status,
  };

  if (existing[0]) {
    await db.update(projectPages).set(values).where(eq(projectPages.id, existing[0].id));
  } else {
    await db.insert(projectPages).values(values);
  }
}

async function createGenerationRow(values: {
  projectId: number;
  pageNumber: number;
  version: number;
  prompt: string;
  command?: string | null;
  referenceImageKey?: string | null;
  parentGenerationId?: number | null;
}): Promise<number> {
  const db = await requireDb();
  const inserted = await db
    .insert(generations)
    .values({
      projectId: values.projectId,
      pageNumber: values.pageNumber,
      version: values.version,
      provider: "manus-image-service",
      model: "gemini-3-pro-image",
      prompt: values.prompt,
      command: values.command ?? null,
      referenceImageKey: values.referenceImageKey ?? null,
      parentGenerationId: values.parentGenerationId ?? null,
      status: "pending",
      generationParameters: JSON.stringify({ pageNumber: values.pageNumber, version: values.version }),
    })
    .$returningId();
  return inserted[0].id;
}

async function failGeneration(id: number, message: string) {
  const db = await requireDb();
  await db
    .update(generations)
    .set({
      status: "failed",
      provider: activeProviderId(),
      errorMessage: message.slice(0, 2000),
    })
    .where(eq(generations.id, id));
}

async function nextVersion(projectId: number, pageNumber: number): Promise<number> {
  const db = await requireDb();
  const [row] = await db
    .select({ maxVersion: sql<number>`coalesce(max(${generations.version}), 0)` })
    .from(generations)
    .where(and(eq(generations.projectId, projectId), eq(generations.pageNumber, pageNumber)));
  return Number(row?.maxVersion ?? 0) + 1;
}

async function generatePage(args: PageGenerationArgs): Promise<void> {
  const { project, product, brand, format, style, plan, pagesCount, variant } = args;

  const archetype = pickArchetype();
  const references: { url: string; mimeType?: string }[] = [
    { url: await signedUrlForModel(product.imageKey), mimeType: "image/jpeg" },
  ];

  let prompt: string;
  if (args.command && args.baseGeneration?.generatedImageKey) {
    prompt = buildEditPrompt({
      command: args.command,
      product,
      brand,
      format,
      style,
      hasLogo: Boolean(brand.logoKey),
      page: plan,
    });
  } else {
    prompt = buildGenerationPrompt({
      product,
      brand,
      format,
      style,
      customInstructions: project.customInstructions,
      archetype,
      hasLogo: Boolean(brand.logoKey),
      variant,
      page: plan,
      pagesCount,
      previousPageNote: args.previousNote ?? null,
    });
  }

  if (brand.logoKey) {
    references.push({ url: await signedUrlForModel(brand.logoKey), mimeType: "image/png" });
  }

  if (args.command && args.baseGeneration?.generatedImageKey) {
    references.unshift({ url: await signedUrlForModel(args.baseGeneration.generatedImageKey), mimeType: "image/png" });
  } else if (args.previousImageKey) {
    references.push({ url: await signedUrlForModel(args.previousImageKey), mimeType: "image/png" });
    prompt += `\n\n## CONTINUIDADE\nA última imagem de referência é a página anterior deste carrossel. Use-a como referência de paleta, tipografia, iluminação e acabamento — mas não repita o layout nem os textos dela.`;
  }

  const generationId = await createGenerationRow({
    projectId: project.id,
    pageNumber: plan.pageNumber,
    version: variant,
    prompt,
    command: args.command ?? null,
    referenceImageKey: product.imageKey,
    parentGenerationId: args.baseGeneration?.id ?? null,
  });

  try {
    const artwork = args.command && args.baseGeneration?.generatedImageKey
      ? await editArtwork({
          prompt,
          previousArtKey: args.baseGeneration.generatedImageKey,
          productImageKey: product.imageKey,
          logoKey: brand.logoKey,
          aspectRatio: format.ratio,
        })
      : await generateArtwork({ prompt, references, aspectRatio: format.ratio });

    const normalized = await normalizeToFormat(artwork.buffer, format.width, format.height);
    const stored = await saveGeneratedImage({
      buffer: normalized.buffer,
      keyPrefix: `projects/${project.id}/p${plan.pageNumber}-v${variant}`,
      mimeType: "image/png",
    });

    const db = await requireDb();
    await db
      .update(generations)
      .set({
        status: "success",
        generatedImageKey: stored.key,
        generatedImageUrl: stored.url,
        width: normalized.width,
        height: normalized.height,
        model: artwork.model,
        provider: artwork.provider,
      })
      .where(eq(generations.id, generationId));

    await storePage({
      projectId: project.id,
      plan,
      generationId,
      imageKey: stored.key,
      imageUrl: stored.url,
      status: "ready",
    });
  } catch (error) {
    const detail =
      error && typeof error === "object" && "detail" in error
        ? String((error as { detail?: string }).detail ?? "")
        : "";
    const base = error instanceof Error ? error.message : "Falha ao gerar a imagem";
    const message = detail ? `${base} — ${detail}` : base;
    await failGeneration(generationId, message);
    throw error;
  }
}

async function runProject(projectId: number) {
  if (runningProjects.has(projectId)) return;
  runningProjects.add(projectId);
  const db = await requireDb();

  try {
    await db.update(projects).set({ status: "generating" }).where(eq(projects.id, projectId));

    const projectRows = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
    const project = projectRows[0];
    if (!project) throw new Error("Projeto não encontrado.");

    const productRows = await db.select().from(products).where(eq(products.id, project.productId)).limit(1);
    const productBase = productRows[0];
    if (!productBase) throw new Error("Produto do projeto não encontrado.");

    const product = await ensureAnalysis(productBase);
    const brand = await getBrandSettings();
    const format = resolveFormat(project.format);
    const style = resolveStyle(project.artisticStyle);

    let plans: PagePlan[];
    if (format.carousel) {
      plans = await planCarousel({
        product,
        style,
        pagesCount: project.pagesCount,
        instructions: project.customInstructions,
      });
    } else {
      plans = [
        {
          pageNumber: 1,
          role: "arte única",
          headline: product.name,
          showPrice: true,
          artNote: null,
        },
      ];
    }

    let previousImageKey: string | null = null;
    let previousNote: string | null = null;

    for (const plan of plans) {
      await generatePage({
        project,
        product,
        brand,
        format,
        style,
        plan,
        pagesCount: plans.length,
        variant: 1,
        previousImageKey,
        previousNote,
      });
      previousNote = `${plan.role}: "${plan.headline}"`;
      const pageRows = await db
        .select()
        .from(projectPages)
        .where(and(eq(projectPages.projectId, projectId), eq(projectPages.pageNumber, plan.pageNumber)))
        .limit(1);
      previousImageKey = pageRows[0]?.imageKey ?? null;
    }

    await db.update(projects).set({ status: "ready" }).where(eq(projects.id, projectId));
  } catch (error) {
    console.error(`[studio] projeto ${projectId} falhou:`, (error as Error).message);
    await db.update(projects).set({ status: "failed" }).where(eq(projects.id, projectId));
  } finally {
    runningProjects.delete(projectId);
  }
}

export async function startGeneration(input: {
  productId: number;
  format: string;
  style: string;
  pagesCount?: number;
  instructions?: string | null;
  name?: string | null;
}): Promise<{ projectId: number }> {
  const db = await requireDb();
  const product = await getProductById(input.productId);
  if (!product) throw new Error("Produto não encontrado.");
  const format = resolveFormat(input.format);
  const style = resolveStyle(input.style);

  const pagesCount = format.carousel
    ? Math.min(MAX_PAGES, Math.max(MIN_CAROUSEL_PAGES, input.pagesCount ?? 3))
    : 1;

  await assertBudget(pagesCount);

  const inserted = await db
    .insert(projects)
    .values({
      name: (input.name?.trim() || `${product.name} · ${style.label}`).slice(0, 200),
      productId: product.id,
      format: format.key,
      pagesCount,
      artisticStyle: style.key,
      customInstructions: input.instructions?.trim() || null,
      status: "generating",
    })
    .$returningId();

  const projectId = inserted[0].id;
  void runProject(projectId).catch(error => {
    console.error("[studio] erro não tratado:", error);
  });

  return { projectId };
}

export async function regeneratePage(input: {
  projectId: number;
  pageNumber: number;
  instructions?: string | null;
}): Promise<{ ok: true }> {
  const db = await requireDb();
  const projectRows = await db.select().from(projects).where(eq(projects.id, input.projectId)).limit(1);
  const project = projectRows[0];
  if (!project) throw new Error("Projeto não encontrado.");
  if (runningProjects.has(project.id)) throw new Error("Este projeto já está gerando. Aguarde terminar.");

  const product = await getProductById(project.productId);
  if (!product) throw new Error("Produto não encontrado.");

  const pageRows = await db
    .select()
    .from(projectPages)
    .where(and(eq(projectPages.projectId, project.id), eq(projectPages.pageNumber, input.pageNumber)))
    .limit(1);
  const page = pageRows[0];
  if (!page) throw new Error("Página não encontrada.");

  await assertBudget(1);
  const brand = await getBrandSettings();
  const format = resolveFormat(project.format);
  const style = resolveStyle(project.artisticStyle);
  const plan = parsePlan(page.planJson) ?? {
    pageNumber: page.pageNumber,
    role: page.role ?? "arte",
    headline: page.headline ?? product.name,
  };

  const projectWithInstructions: Project = {
    ...project,
    customInstructions: input.instructions?.trim()
      ? `${project.customInstructions ?? ""}\n${input.instructions.trim()}`.trim()
      : project.customInstructions,
  };

  runningProjects.add(project.id);
  await db.update(projects).set({ status: "generating" }).where(eq(projects.id, project.id));

  void (async () => {
    try {
      await generatePage({
        project: projectWithInstructions,
        product: await ensureAnalysis(product),
        brand,
        format,
        style,
        plan,
        pagesCount: project.pagesCount,
        variant: await nextVersion(project.id, input.pageNumber),
      });
      await db.update(projects).set({ status: "ready" }).where(eq(projects.id, project.id));
    } catch (error) {
      console.error("[studio] regeneração falhou:", (error as Error).message);
      await db.update(projects).set({ status: "failed" }).where(eq(projects.id, project.id));
    } finally {
      runningProjects.delete(project.id);
    }
  })();

  return { ok: true };
}

export async function editPage(input: {
  projectId: number;
  pageNumber: number;
  command: string;
}): Promise<{ ok: true }> {
  const db = await requireDb();
  const command = input.command.trim();
  if (command.length < 3) throw new Error("Descreva o ajuste que você quer na arte.");

  const projectRows = await db.select().from(projects).where(eq(projects.id, input.projectId)).limit(1);
  const project = projectRows[0];
  if (!project) throw new Error("Projeto não encontrado.");
  if (runningProjects.has(project.id)) throw new Error("Este projeto já está gerando. Aguarde terminar.");

  const product = await getProductById(project.productId);
  if (!product) throw new Error("Produto não encontrado.");

  const baseRows = await db
    .select()
    .from(generations)
    .where(
      and(
        eq(generations.projectId, project.id),
        eq(generations.pageNumber, input.pageNumber),
        eq(generations.status, "success"),
      ),
    )
    .orderBy(desc(generations.version))
    .limit(1);
  const base = baseRows[0];
  if (!base?.generatedImageKey) throw new Error("Gere uma arte antes de pedir ajustes.");
  const baseGeneration = { id: base.id, generatedImageKey: base.generatedImageKey };

  const pageRows = await db
    .select()
    .from(projectPages)
    .where(and(eq(projectPages.projectId, project.id), eq(projectPages.pageNumber, input.pageNumber)))
    .limit(1);
  const page = pageRows[0];
  const plan = parsePlan(page?.planJson) ?? {
    pageNumber: input.pageNumber,
    role: page?.role ?? "arte",
    headline: page?.headline ?? product.name,
  };

  await assertBudget(1);
  const brand = await getBrandSettings();
  const format = resolveFormat(project.format);
  const style = resolveStyle(project.artisticStyle);

  runningProjects.add(project.id);
  await db.update(projects).set({ status: "generating" }).where(eq(projects.id, project.id));

  void (async () => {
    try {
      await generatePage({
        project,
        product: await ensureAnalysis(product),
        brand,
        format,
        style,
        plan,
        pagesCount: project.pagesCount,
        variant: await nextVersion(project.id, input.pageNumber),
        command,
        baseGeneration,
      });
      await db.update(projects).set({ status: "ready" }).where(eq(projects.id, project.id));
    } catch (error) {
      console.error("[studio] edição falhou:", (error as Error).message);
      await db.update(projects).set({ status: "failed" }).where(eq(projects.id, project.id));
    } finally {
      runningProjects.delete(project.id);
    }
  })();

  return { ok: true };
}

function parsePlan(value?: string | null): PagePlan | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as PagePlan;
  } catch {
    return null;
  }
}

export async function approveProject(input: { projectId: number; generationId?: number }): Promise<{ ok: true }> {
  const db = await requireDb();
  await db
    .update(projects)
    .set({ status: "approved", approvedGenerationId: input.generationId ?? null })
    .where(eq(projects.id, input.projectId));
  if (input.generationId) {
    await db
      .update(projectPages)
      .set({ status: "approved" })
      .where(
        and(eq(projectPages.projectId, input.projectId), eq(projectPages.generationId, input.generationId)),
      );
  }
  return { ok: true };
}

export async function setPageGeneration(input: {
  projectId: number;
  pageNumber: number;
  generationId: number;
}): Promise<{ ok: true }> {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(generations)
    .where(and(eq(generations.id, input.generationId), eq(generations.projectId, input.projectId)))
    .limit(1);
  const generation = rows[0];
  if (!generation?.generatedImageKey || !generation.generatedImageUrl) {
    throw new Error("Versão selecionada não está disponível.");
  }
  const pageRows = await db
    .select()
    .from(projectPages)
    .where(and(eq(projectPages.projectId, input.projectId), eq(projectPages.pageNumber, input.pageNumber)))
    .limit(1);
  const page = pageRows[0];
  if (!page) throw new Error("Página não encontrada.");

  await db
    .update(projectPages)
    .set({
      generationId: generation.id,
      imageKey: generation.generatedImageKey,
      imageUrl: generation.generatedImageUrl,
      status: "ready",
    })
    .where(eq(projectPages.id, page.id));
  return { ok: true };
}

export async function getProjectDetail(projectId: number) {
  const db = await requireDb();
  const projectRows = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  const project = projectRows[0];
  if (!project) return null;

  const [productRows, pages, versions, exportRows] = await Promise.all([
    db.select().from(products).where(eq(products.id, project.productId)).limit(1),
    db.select().from(projectPages).where(eq(projectPages.projectId, projectId)).orderBy(projectPages.pageNumber),
    db
      .select()
      .from(generations)
      .where(eq(generations.projectId, projectId))
      .orderBy(desc(generations.version), desc(generations.id)),
    db.select().from(exportsTable).where(eq(exportsTable.projectId, projectId)).orderBy(desc(exportsTable.createdAt)).limit(30),
  ]);

  const brand = await getBrandSettings();

  return {
    project,
    product: productRows[0] ?? null,
    pages,
    versions,
    exports: exportRows,
    brand,
    format: FORMATS[project.format as keyof typeof FORMATS] ?? FORMATS.square,
    style: STYLES[project.artisticStyle as keyof typeof STYLES] ?? STYLES.premium3d,
  };
}

export async function listProjects(limit = 40) {
  const db = await requireDb();
  const rows = await db
    .select({
      project: projects,
      productName: products.name,
      productImage: products.imageUrl,
    })
    .from(projects)
    .leftJoin(products, eq(projects.productId, products.id))
    .orderBy(desc(projects.createdAt))
    .limit(limit);

  const withPages = await Promise.all(
    rows.map(async row => {
      const pages = await db
        .select()
        .from(projectPages)
        .where(eq(projectPages.projectId, row.project.id))
        .orderBy(projectPages.pageNumber);
      return {
        ...row.project,
        productName: row.productName,
        productImage: row.productImage,
        coverImage: pages[0]?.imageUrl ?? null,
        pages,
      };
    }),
  );

  return withPages;
}

export async function registerExport(input: {
  projectId: number;
  generationId?: number | null;
  pageNumber?: number | null;
  fileType: "png" | "jpeg";
  width: number;
  height: number;
}) {
  const db = await requireDb();
  await db.insert(exportsTable).values({
    projectId: input.projectId,
    generationId: input.generationId ?? null,
    pageNumber: input.pageNumber ?? null,
    fileType: input.fileType,
    width: input.width,
    height: input.height,
  });
}

export function isProjectRunning(projectId: number): boolean {
  return runningProjects.has(projectId);
}

/** Última falha registrada (para diagnóstico honesto na interface). */
export async function getLastGenerationFailure(): Promise<{
  message: string;
  createdAt: string;
} | null> {
  try {
    const db = await getDb();
    if (!db) return null;
    const rows = await db
      .select({ message: generations.errorMessage, createdAt: generations.createdAt })
      .from(generations)
      .where(eq(generations.status, "failed"))
      .orderBy(desc(generations.id))
      .limit(1);
    const row = rows[0];
    if (!row?.message) return null;
    return { message: row.message, createdAt: row.createdAt.toISOString() };
  } catch {
    return null;
  }
}
