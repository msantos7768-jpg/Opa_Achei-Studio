import type { Express } from "express";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { ENV } from "./env";
import { isLocalStorage, localStorageRoot } from "../storage";

const CONTENT_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".zip": "application/zip",
  ".json": "application/json",
};

/**
 * Modo local: entrega os arquivos de STORAGE_DIR sem depender da nuvem.
 */
export function registerLocalStorage(app: Express) {
  app.get("/manus-storage/*", async (req, res) => {
    const key = (req.params as Record<string, string>)[0];
    if (!key) {
      res.status(400).send("Missing storage key");
      return;
    }
    const root = localStorageRoot();
    const target = path.resolve(root, key);
    if (!target.startsWith(root + path.sep)) {
      res.status(400).send("Invalid storage key");
      return;
    }
    try {
      const info = await stat(target);
      if (!info.isFile()) throw new Error("not a file");
      res.set(
        "Content-Type",
        CONTENT_TYPES[path.extname(target).toLowerCase()] ?? "application/octet-stream",
      );
      res.set("Content-Length", String(info.size));
      res.set("Cache-Control", "public, max-age=3600");
      createReadStream(target).pipe(res);
    } catch {
      res.status(404).send("Arquivo não encontrado");
    }
  });
}

export function registerStorageProxy(app: Express) {
  if (isLocalStorage()) {
    registerLocalStorage(app);
    return;
  }
  app.get("/manus-storage/*", async (req, res) => {
    const key = (req.params as Record<string, string>)[0];
    if (!key) {
      res.status(400).send("Missing storage key");
      return;
    }

    if (!ENV.forgeApiUrl || !ENV.forgeApiKey) {
      res.status(500).send("Storage proxy not configured");
      return;
    }

    try {
      const forgeUrl = new URL(
        "v1/storage/presign/get",
        ENV.forgeApiUrl.replace(/\/+$/, "") + "/",
      );
      forgeUrl.searchParams.set("path", key);

      const forgeResp = await fetch(forgeUrl, {
        headers: { Authorization: `Bearer ${ENV.forgeApiKey}` },
      });

      if (!forgeResp.ok) {
        const body = await forgeResp.text().catch(() => "");
        console.error(`[StorageProxy] forge error: ${forgeResp.status} ${body}`);
        res.status(502).send("Storage backend error");
        return;
      }

      const { url } = (await forgeResp.json()) as { url: string };
      if (!url) {
        res.status(502).send("Empty signed URL from backend");
        return;
      }

      res.set("Cache-Control", "no-store");
      res.redirect(307, url);
    } catch (err) {
      console.error("[StorageProxy] failed:", err);
      res.status(502).send("Storage proxy error");
    }
  });
}
