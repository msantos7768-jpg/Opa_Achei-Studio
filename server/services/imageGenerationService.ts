import { ENV } from "../_core/env";
import {
  geminiGenerateImage,
  geminiListModels,
  GEMINI_IMAGE_MODEL,
  hasGeminiKey,
} from "./geminiClient";

export type ImageReference = { url: string; mimeType?: string };

export type GenerateArtworkInput = {
  prompt: string;
  references: ImageReference[];
  model?: string;
  /** Proporção pedida ao modelo, no formato "1:1", "4:5", "9:16". */
  aspectRatio?: string;
};

export type GeneratedArtwork = {
  buffer: Buffer;
  mimeType: string;
  model: string;
  provider: string;
};

export class ImageProviderError extends Error {
  readonly detail: string;
  readonly status?: number;
  constructor(message: string, detail = "", status?: number) {
    super(message);
    this.name = "ImageProviderError";
    this.detail = detail;
    this.status = status;
  }
}

export interface ArtworkProvider {
  id: string;
  defaultModel: string;
  generate(input: GenerateArtworkInput): Promise<GeneratedArtwork>;
}

const DEFAULT_MODEL = "MODEL_GEMINI_3_PRO_IMAGE";
const MODEL_LABEL = "gemini-3-pro-image";

function baseUrl(): string {
  if (!ENV.forgeApiUrl) {
    throw new ImageProviderError(
      "Serviço de imagens não configurado",
      "A variável MANUS_API_URL não está disponível neste ambiente.",
    );
  }
  return ENV.forgeApiUrl.replace(/\/+$/, "");
}

async function callImageService<T>(method: string, body: unknown): Promise<T> {
  if (!ENV.forgeApiKey) {
    throw new ImageProviderError(
      "Credencial do serviço de imagens ausente",
      "A variável MANUS_API_KEY não está disponível neste ambiente.",
    );
  }
  const url = `${baseUrl()}/images.v1.ImageService/${method}`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "connect-protocol-version": "1",
      authorization: `Bearer ${ENV.forgeApiKey}`,
    },
    body: JSON.stringify(body),
  });

  const text = await response.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const friendly = friendlyProviderMessage(text);
    throw new ImageProviderError(friendly.title, friendly.detail, response.status);
  }
  const envelope = parsed as { error?: { message?: string }; [key: string]: unknown } | null;
  if (envelope?.error) {
    throw new ImageProviderError(
      "O modelo de imagens retornou um erro",
      envelope.error.message ?? JSON.stringify(envelope.error).slice(0, 800),
    );
  }
  if (!envelope) {
    throw new ImageProviderError("Resposta vazia do modelo de imagens", text.slice(0, 400));
  }
  return envelope as T;
}

type GenerateResponse = {
  image?: { b64Json?: string; url?: string; mimeType?: string };
};

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Traduz erros do provedor em mensagens acionáveis. O detalhe técnico é
 * preservado para diagnóstico — nunca escondemos a causa real.
 */
function friendlyProviderMessage(raw: string): { title: string; detail: string } {
  const text = raw || "";
  const lower = text.toLowerCase();
  if (lower.includes("usage exhausted") || lower.includes("quota") || lower.includes("insufficient")) {
    return {
      title: "Limite de geração de imagens da conta atingido",
      detail: `O provedor respondeu: ${text.slice(0, 400)}. Recarregue créditos ou aguarde a renovação do período para voltar a gerar artes.`,
    };
  }
  if (lower.includes("safety") || lower.includes("blocked")) {
    return {
      title: "O modelo bloqueou esta solicitação por política de conteúdo",
      detail: `Detalhe: ${text.slice(0, 400)}. Ajuste as instruções ou troque a fotografia e tente novamente.`,
    };
  }
  if (lower.includes("too large") || lower.includes("image size") || lower.includes("resolution")) {
    return {
      title: "A imagem de referência não foi aceita",
      detail: `Detalhe: ${text.slice(0, 400)}. Tente uma foto menor ou em outro formato.`,
    };
  }
  return {
    title: "O modelo de imagens recusou a solicitação",
    detail: text.slice(0, 800) || "Sem detalhe retornado pelo provedor.",
  };
}

/**
 * Provedor real da plataforma (images.v1.ImageService). O modelo recebe a
 * fotografia do produto como referência e desenha a peça completa, tipografia
 * inclusa. Não há fallback silencioso: falha é falha.
 */
class PlatformImageProvider implements ArtworkProvider {
  id = "manus-image-service";
  defaultModel = DEFAULT_MODEL;

  async generate(input: GenerateArtworkInput): Promise<GeneratedArtwork> {
    const model = input.model ?? this.defaultModel;
    let lastError: ImageProviderError | null = null;

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const result = await callImageService<GenerateResponse>("GenerateImage", {
          prompt: input.prompt,
          model,
          originalImages: input.references.map(reference => ({
            url: reference.url,
            ...(reference.mimeType ? { mimeType: reference.mimeType } : {}),
          })),
        });

        const image = result.image;
        if (!image) {
          throw new ImageProviderError(
            "O modelo não devolveu imagem",
            JSON.stringify(result).slice(0, 600),
          );
        }
        if (image.b64Json) {
          return {
            buffer: Buffer.from(image.b64Json, "base64"),
            mimeType: image.mimeType ?? "image/png",
            model: MODEL_LABEL,
            provider: this.id,
          };
        }
        if (image.url) {
          const download = await fetch(image.url);
          if (!download.ok) {
            throw new ImageProviderError(
              "Não foi possível baixar a imagem gerada",
              `HTTP ${download.status}`,
            );
          }
          return {
            buffer: Buffer.from(await download.arrayBuffer()),
            mimeType: image.mimeType ?? "image/png",
            model: MODEL_LABEL,
            provider: this.id,
          };
        }
        throw new ImageProviderError("Imagem gerada sem bytes", "Resposta sem b64Json ou url");
      } catch (error) {
        const providerError =
          error instanceof ImageProviderError
            ? error
            : new ImageProviderError("Falha ao gerar a imagem", (error as Error).message);
        lastError = providerError;
        const transient =
          providerError.status === undefined ||
          providerError.status === 429 ||
          providerError.status >= 500;
        if (!transient || attempt === 2) break;
        await sleep(2000 * (attempt + 1));
      }
    }

    throw lastError ?? new ImageProviderError("Falha ao gerar a imagem");
  }
}

export const artworkProvider: ArtworkProvider = new PlatformImageProvider();

/**
 * Provedor com a chave própria do Google (GEMINI_API_KEY). Usa exatamente o
 * mesmo modelo da plataforma e recebe a foto do produto como referência.
 * É escolhido automaticamente quando a chave está presente no ambiente.
 */
class GeminiImageProvider implements ArtworkProvider {
  id = "google-gemini";
  defaultModel = GEMINI_IMAGE_MODEL();

  async generate(input: GenerateArtworkInput): Promise<GeneratedArtwork> {
    const result = await geminiGenerateImage({
      prompt: input.prompt,
      references: input.references,
      aspectRatio: input.aspectRatio,
      model: input.model && !input.model.startsWith("MODEL_") ? input.model : this.defaultModel,
    });
    return {
      buffer: result.buffer,
      mimeType: result.mimeType,
      model: result.model,
      provider: this.id,
    };
  }
}

function selectProvider(): ArtworkProvider {
  return hasGeminiKey() ? new GeminiImageProvider() : new PlatformImageProvider();
}

export async function generateArtwork(input: GenerateArtworkInput): Promise<GeneratedArtwork> {
  return selectProvider().generate(input);
}

/** Nome do provedor em uso, exibido no diagnóstico da tela Marca. */
export function activeProviderId(): string {
  return hasGeminiKey() ? "google-gemini" : "manus-image-service";
}

export async function listImageModels(): Promise<{ model: string; id: string }[]> {
  if (hasGeminiKey()) {
    return [{ model: GEMINI_IMAGE_MODEL(), id: GEMINI_IMAGE_MODEL() }];
  }
  const result = await callImageService<{ models?: { model: string; id: string }[] }>(
    "ListModels",
    {},
  );
  return result.models ?? [];
}

/** Diagnóstico honesto: a integração está realmente utilizável? */
export async function checkImageService(): Promise<{
  ok: boolean;
  models: string[];
  message?: string;
}> {
  if (hasGeminiKey()) {
    try {
      const models = await geminiListModels();
      const model = GEMINI_IMAGE_MODEL();
      if (!models.includes(model)) {
        return {
          ok: false,
          models,
          message: `A chave do Google não lista o modelo ${model}. Defina GEMINI_IMAGE_MODEL com um dos modelos disponíveis na sua conta.`,
        };
      }
      return { ok: true, models: [model] };
    } catch (error) {
      return {
        ok: false,
        models: [],
        message: error instanceof Error ? error.message : "Falha desconhecida",
      };
    }
  }
  try {
    const models = await listImageModels();
    return { ok: models.length > 0, models: models.map(item => item.id) };
  } catch (error) {
    return {
      ok: false,
      models: [],
      message: error instanceof Error ? error.message : "Falha desconhecida",
    };
  }
}
