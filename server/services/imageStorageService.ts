import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { storageGetSignedUrl, storagePut } from "../storage";

export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;

const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export type StoredImage = {
  key: string;
  url: string;
  mimeType: string;
  width: number;
  height: number;
  bytes: number;
};

export class UploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UploadError";
  }
}

function parseDataUrl(dataUrl: string): { mimeType: string; buffer: Buffer } {
  const match = /^data:([a-zA-Z0-9/+.-]+);base64,([\s\S]+)$/.exec(dataUrl.trim());
  if (!match) throw new UploadError("Arquivo inválido: envie a imagem como base64 (data URL).");
  const mimeType = match[1].toLowerCase();
  const buffer = Buffer.from(match[2], "base64");
  return { mimeType, buffer };
}

function extensionFor(mimeType: string): string {
  const entry = Object.entries(MIME_BY_EXT).find(([, mime]) => mime === mimeType);
  return entry ? entry[0] : "png";
}

/**
 * Valida (formato, tamanho e integridade real do arquivo), normaliza e envia
 * a imagem para o armazenamento do projeto, devolvendo a chave estável.
 */
export async function saveImageFromDataUrl(options: {
  dataUrl: string;
  prefix: string;
  maxDimension?: number;
  keepAlpha?: boolean;
}): Promise<StoredImage> {
  const { dataUrl, prefix, maxDimension = 2048, keepAlpha = false } = options;
  const { mimeType, buffer } = parseDataUrl(dataUrl);

  if (!MIME_BY_EXT[extensionFor(mimeType)]) {
    throw new UploadError("Formato não suportado. Use JPG, JPEG, PNG ou WEBP.");
  }
  if (buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new UploadError("A imagem passa de 12 MB. Reduza o arquivo e tente novamente.");
  }
  if (buffer.byteLength < 512) {
    throw new UploadError("O arquivo enviado está vazio ou corrompido.");
  }

  let pipeline = sharp(buffer, { failOn: "error" }).rotate();
  const meta = await pipeline.metadata().catch(() => null);
  if (!meta?.width || !meta?.height) {
    throw new UploadError("Não foi possível ler a imagem enviada. Ela pode estar corrompida.");
  }
  if (meta.width < 120 || meta.height < 120) {
    throw new UploadError("A imagem é muito pequena. Envie uma foto com pelo menos 120 px no menor lado.");
  }

  if (meta.width > maxDimension || meta.height > maxDimension) {
    pipeline = pipeline.resize({
      width: maxDimension,
      height: maxDimension,
      fit: "inside",
      withoutEnlargement: true,
    });
  }

  const normalized = keepAlpha
    ? await pipeline.png({ compressionLevel: 9 }).toBuffer()
    : await pipeline.jpeg({ quality: 94, mozjpeg: true }).toBuffer();

  const outputMime = keepAlpha ? "image/png" : "image/jpeg";
  const key = `${prefix}-${randomUUID().slice(0, 8)}.${keepAlpha ? "png" : "jpg"}`;
  const stored = await storagePut(key, normalized, outputMime);
  const finalMeta = await sharp(normalized).metadata();

  return {
    key: stored.key,
    url: stored.url,
    mimeType: outputMime,
    width: finalMeta.width ?? meta.width,
    height: finalMeta.height ?? meta.height,
    bytes: normalized.byteLength,
  };
}

/** Envia bytes já processados (artes geradas) para o armazenamento. */
export async function saveGeneratedImage(options: {
  buffer: Buffer;
  keyPrefix: string;
  mimeType?: string;
}): Promise<StoredImage> {
  const mimeType = options.mimeType ?? "image/png";
  const ext = extensionFor(mimeType);
  const key = `${options.keyPrefix}-${randomUUID().slice(0, 8)}.${ext}`;
  const stored = await storagePut(key, options.buffer, mimeType);
  const meta = await sharp(options.buffer).metadata();
  return {
    key: stored.key,
    url: stored.url,
    mimeType,
    width: meta.width ?? 0,
    height: meta.height ?? 0,
    bytes: options.buffer.byteLength,
  };
}

/**
 * URL pública temporária — necessária porque o modelo só consegue buscar
 * a imagem de referência por uma URL absoluta, não pelo caminho relativo
 * `/manus-storage/...` usado na interface.
 */
export async function signedUrlForModel(key: string): Promise<string> {
  return storageGetSignedUrl(key);
}

export async function readStoredImage(key: string): Promise<Buffer> {
  const url = await storageGetSignedUrl(key);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Não foi possível ler a imagem armazenada (${response.status}).`);
  }
  return Buffer.from(await response.arrayBuffer());
}
