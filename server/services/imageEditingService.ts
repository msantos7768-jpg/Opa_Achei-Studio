import { generateArtwork, type GeneratedArtwork } from "./imageGenerationService";
import { signedUrlForModel } from "./imageStorageService";

/**
 * Edição por comando: a arte anterior é a referência principal, a foto real do
 * produto entra como segunda referência para não deformar o objeto e o logo
 * (quando existir) como terceira.
 */
export async function editArtwork(options: {
  prompt: string;
  previousArtKey: string;
  productImageKey: string;
  logoKey?: string | null;
  aspectRatio?: string;
}): Promise<GeneratedArtwork> {
  const [previousUrl, productUrl, logoUrl] = await Promise.all([
    signedUrlForModel(options.previousArtKey),
    signedUrlForModel(options.productImageKey),
    options.logoKey ? signedUrlForModel(options.logoKey) : Promise.resolve(null),
  ]);

  const references = [
    { url: previousUrl, mimeType: "image/png" },
    { url: productUrl, mimeType: "image/jpeg" },
    ...(logoUrl ? [{ url: logoUrl, mimeType: "image/png" }] : []),
  ];

  return generateArtwork({
    prompt: options.prompt,
    references,
    aspectRatio: options.aspectRatio,
  });
}
