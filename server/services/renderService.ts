import sharp from "sharp";

export type NormalizedImage = {
  buffer: Buffer;
  width: number;
  height: number;
  /** "cover" = leve recorte; "pad" = arte preservada com fundo desfocado. */
  fit: "cover" | "pad";
};

/**
 * Ajusta a arte gerada para as dimensões exatas do formato escolhido.
 *
 * O modelo devolve proporções aproximadas (ex.: 768×1376 para 9:16). Quando a
 * diferença é pequena, um recorte central de poucos pixels resolve. Quando é
 * grande (o modelo ignorou a proporção), a arte é preservada inteira sobre um
 * fundo desfocado — cortar texto seria pior que uma borda suave.
 */
export async function normalizeToFormat(
  buffer: Buffer,
  width: number,
  height: number,
): Promise<NormalizedImage> {
  const meta = await sharp(buffer).metadata();
  const sourceRatio = (meta.width ?? 1) / (meta.height ?? 1);
  const targetRatio = width / height;
  const deviation = Math.abs(sourceRatio - targetRatio) / targetRatio;

  if (deviation <= 0.08) {
    const output = await sharp(buffer)
      .resize({ width, height, fit: "cover", position: "centre", kernel: "lanczos3" })
      .sharpen({ sigma: 0.6 })
      .png({ compressionLevel: 8 })
      .toBuffer();
    return { buffer: output, width, height, fit: "cover" };
  }

  const background = await sharp(buffer)
    .resize({ width, height, fit: "cover", position: "centre" })
    .blur(28)
    .modulate({ brightness: 0.94 })
    .toBuffer();

  const foreground = await sharp(buffer)
    .resize({ width, height, fit: "inside", withoutEnlargement: false })
    .toBuffer();

  const output = await sharp(background)
    .composite([{ input: foreground, gravity: "centre" }])
    .png({ compressionLevel: 8 })
    .toBuffer();

  return { buffer: output, width, height, fit: "pad" };
}

export type ExportType = "png" | "jpeg";

export async function encodeForExport(
  buffer: Buffer,
  width: number,
  height: number,
  type: ExportType,
): Promise<Buffer> {
  const normalized = await normalizeToFormat(buffer, width, height);
  if (type === "jpeg") {
    return sharp(normalized.buffer)
      .flatten({ background: "#FFFFFF" })
      .jpeg({ quality: 92, mozjpeg: true })
      .toBuffer();
  }
  return normalized.buffer;
}

export async function imageDimensions(buffer: Buffer) {
  const meta = await sharp(buffer).metadata();
  return { width: meta.width ?? 0, height: meta.height ?? 0 };
}
