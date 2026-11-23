/**
 * Cliente direto da API do Google Gemini.
 *
 * Serve para quem quer usar a própria chave do Google em vez do serviço
 * gerenciado da plataforma. Basta definir GEMINI_API_KEY no ambiente; o resto
 * do aplicativo não muda, porque este módulo respeita as mesmas interfaces.
 *
 * Endpoint usado: POST {base}/models/{model}:generateContent
 * Documentação: https://ai.google.dev/gemini-api/docs/image-generation
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { isLocalStorage, localStorageRoot } from "../storage";

const DEFAULT_BASE = "https://generativelanguage.googleapis.com/v1beta";

export const GEMINI_API_BASE = () =>
  (process.env.GEMINI_API_BASE ?? DEFAULT_BASE).replace(/\/+$/, "");

export const GEMINI_IMAGE_MODEL = () => process.env.GEMINI_IMAGE_MODEL ?? "gemini-3-pro-image";
export const GEMINI_TEXT_MODEL = () => process.env.GEMINI_TEXT_MODEL ?? "gemini-3.8-flash";
export const GEMINI_VISION_MODEL = () =>
  process.env.GEMINI_VISION_MODEL ?? process.env.GEMINI_TEXT_MODEL ?? "gemini-3.8-flash";

export function hasGeminiKey(): boolean {
  return Boolean((process.env.GEMINI_API_KEY ?? "").trim());
}

export class GeminiError extends Error {
  readonly detail: string;
  readonly status?: number;
  constructor(message: string, detail = "", status?: number) {
    super(message);
    this.name = "GeminiError";
    this.detail = detail;
    this.status = status;
  }
}

type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

type GeminiResponse = {
  candidates?: {
    content?: { parts?: ({ text?: string; thought?: boolean; inlineData?: { mimeType?: string; data?: string } })[] };
    finishReason?: string;
  }[];
  promptFeedback?: { blockReason?: string; blockReasonMessage?: string };
  error?: { message?: string; status?: string; code?: number };
};

/** Traduz erros da API em mensagens acionáveis, sem esconder a causa real. */
function friendlyGeminiError(raw: string, status: number): GeminiError {
  const text = raw || "";
  const lower = text.toLowerCase();

  if (status === 401 || status === 403 || lower.includes("api key not valid") || lower.includes("api_key_invalid")) {
    return new GeminiError(
      "Chave do Google Gemini inválida ou sem permissão",
      `O Google respondeu: ${text.slice(0, 400)}. Confira a chave em aistudio.google.com/apikey e se a API Generative Language está habilitada no projeto.`,
      status,
    );
  }
  if (status === 404 || lower.includes("is not found") || lower.includes("not supported")) {
    return new GeminiError(
      "Modelo não disponível para esta chave",
      `O Google respondeu: ${text.slice(0, 400)}. Ajuste GEMINI_IMAGE_MODEL / GEMINI_TEXT_MODEL para um modelo liberado na sua conta.`,
      status,
    );
  }
  // Free tier com limite zero: o projeto não tem faturamento habilitado.
  if (lower.includes("free_tier") && lower.includes("limit: 0")) {
    return new GeminiError(
      "Sua conta do Google está no nível gratuito, que não inclui este modelo",
      `O Google respondeu: ${text.slice(0, 300)}. Para liberar, habilite o faturamento no projeto do Google Cloud vinculado à chave (console.cloud.google.com/billing) e tente novamente.`,
      status,
    );
  }
  if (status === 429 || lower.includes("quota") || lower.includes("resource_exhausted") || lower.includes("rate limit")) {
    return new GeminiError(
      "Cota do Google Gemini atingida",
      `O Google respondeu: ${text.slice(0, 400)}. Aguarde o minuto seguinte ou verifique o plano e o faturamento do projeto no Google AI Studio.`,
      status,
    );
  }
  if (status === 400 && (lower.includes("billing") || lower.includes("free tier"))) {
    return new GeminiError(
      "Este modelo exige faturamento ativo no Google",
      `O Google respondeu: ${text.slice(0, 400)}. Modelos de imagem normalmente exigem um projeto com cobrança habilitada.`,
      status,
    );
  }
  if (lower.includes("safety") || lower.includes("blocked") || lower.includes("prohibited")) {
    return new GeminiError(
      "O modelo bloqueou esta solicitação por política de conteúdo",
      `Detalhe: ${text.slice(0, 400)}. Ajuste as instruções ou troque a fotografia e tente novamente.`,
      status,
    );
  }
  return new GeminiError(
    "O Google Gemini recusou a solicitação",
    text.slice(0, 800) || `HTTP ${status}`,
    status,
  );
}

async function callGemini(model: string, body: unknown): Promise<GeminiResponse> {
  const key = (process.env.GEMINI_API_KEY ?? "").trim();
  if (!key) {
    throw new GeminiError(
      "Chave do Google Gemini ausente",
      "Defina GEMINI_API_KEY no arquivo .env (ou nas variáveis de ambiente) para gerar artes.",
    );
  }
  const url = `${GEMINI_API_BASE()}/models/${encodeURIComponent(model)}:generateContent`;
  // Instabilidade do Google (503/500) e falhas de rede são temporárias:
  // tentamos novamente com espera crescente antes de desistir.
  let lastError: GeminiError | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await callGeminiOnce(url, key, body);
    } catch (error) {
      const geminiError =
        error instanceof GeminiError
          ? error
          : new GeminiError("Falha ao chamar o Google Gemini", (error as Error).message);
      lastError = geminiError;
      const transient =
        geminiError.status === undefined || geminiError.status === 500 || geminiError.status === 503;
      if (!transient || attempt === 2) break;
      await new Promise(resolve => setTimeout(resolve, 1500 * (attempt + 1)));
    }
  }
  throw lastError ?? new GeminiError("Falha ao chamar o Google Gemini");
}

async function callGeminiOnce(
  url: string,
  key: string,
  body: unknown,
): Promise<GeminiResponse> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(body),
    });
  } catch (error) {
    throw new GeminiError(
      "Não foi possível falar com o Google Gemini",
      `Verifique a conexão com a internet. Detalhe: ${(error as Error).message}`,
    );
  }

  const text = await response.text();
  let parsed: GeminiResponse | null = null;
  try {
    parsed = text ? (JSON.parse(text) as GeminiResponse) : null;
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const message = parsed?.error?.message ?? text;
    throw friendlyGeminiError(message, response.status);
  }
  if (parsed?.error) {
    throw friendlyGeminiError(parsed.error.message ?? text, response.status);
  }
  if (!parsed) {
    throw new GeminiError("Resposta vazia do Google Gemini", text.slice(0, 400));
  }
  return parsed;
}

/**
 * Converte qualquer referência de imagem (data URL, URL https ou caminho
 * /manus-storage) nos bytes que a API precisa receber embutidos.
 */
export async function resolveImageBytes(
  url: string,
): Promise<{ mimeType: string; data: string }> {
  const dataUrl = /^data:([^;]+);base64,(.+)$/s.exec(url);
  if (dataUrl) {
    return { mimeType: dataUrl[1], data: dataUrl[2] };
  }

  const storageMatch = /^\/manus-storage\/(.+)$/.exec(url);
  if (storageMatch) {
    if (isLocalStorage()) {
      const file = path.resolve(localStorageRoot(), storageMatch[1]);
      if (!file.startsWith(localStorageRoot() + path.sep)) {
        throw new GeminiError("Referência de imagem inválida", url);
      }
      const buffer = await readFile(file);
      return { mimeType: guessMimeType(file), data: buffer.toString("base64") };
    }
    const base = (process.env.PUBLIC_BASE_URL ?? "").replace(/\/+$/, "");
    if (!base) {
      throw new GeminiError(
        "Não foi possível ler a imagem de referência",
        "Defina PUBLIC_BASE_URL para que o modelo consiga buscar os arquivos.",
      );
    }
    url = `${base}${url}`;
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new GeminiError(
      "Não foi possível baixar a imagem de referência",
      `HTTP ${response.status} em ${url.slice(0, 120)}`,
      response.status,
    );
  }
  const mimeType = response.headers.get("content-type")?.split(";")[0] ?? "image/png";
  const buffer = Buffer.from(await response.arrayBuffer());
  return { mimeType, data: buffer.toString("base64") };
}

function guessMimeType(file: string): string {
  const ext = path.extname(file).toLowerCase();
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  return "image/png";
}

/** Gera uma arte. A imagem final é o último bloco de imagem que não é "thinking". */
export async function geminiGenerateImage(options: {
  prompt: string;
  references: { url: string; mimeType?: string }[];
  aspectRatio?: string;
  model?: string;
}): Promise<{ buffer: Buffer; mimeType: string; model: string }> {
  const model = options.model ?? GEMINI_IMAGE_MODEL();
  const parts: GeminiPart[] = [{ text: options.prompt }];
  for (const reference of options.references) {
    const image = await resolveImageBytes(reference.url);
    parts.push({ inlineData: image });
  }

  const result = await callGemini(model, {
    contents: [{ role: "user", parts }],
    generationConfig: {
      responseModalities: ["TEXT", "IMAGE"],
      imageConfig: { aspectRatio: options.aspectRatio ?? "1:1" },
    },
  });

  const blocked = result.promptFeedback?.blockReason;
  if (blocked) {
    throw new GeminiError(
      "O modelo bloqueou esta solicitação por política de conteúdo",
      result.promptFeedback?.blockReasonMessage ?? blocked,
    );
  }

  const candidate = result.candidates?.[0];
  const imageParts = (candidate?.content?.parts ?? []).filter(
    part => part.inlineData?.data && !part.thought,
  );
  const last = imageParts[imageParts.length - 1];
  if (!last?.inlineData?.data) {
    const reason = candidate?.finishReason ? ` (motivo: ${candidate.finishReason})` : "";
    throw new GeminiError(
      "O modelo não devolveu imagem",
      `Resposta sem imagem${reason}. Texto retornado: ${(candidate?.content?.parts ?? [])
        .map(part => part.text ?? "")
        .join(" ")
        .slice(0, 400)}`,
    );
  }
  return {
    buffer: Buffer.from(last.inlineData.data, "base64"),
    mimeType: last.inlineData.mimeType ?? "image/png",
    model,
  };
}

type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string | ({ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } })[];
};

/** Conversa de texto (e visão) usando o mesmo formato de mensagens do projeto. */
export async function geminiChat(options: {
  model: string;
  messages: ChatMessage[];
  maxTokens?: number;
  temperature?: number;
  json?: boolean;
}): Promise<string> {
  const system = options.messages
    .filter(message => message.role === "system")
    .map(message => (typeof message.content === "string" ? message.content : ""))
    .join("\n\n")
    .trim();

  const contents: { role: "user" | "model"; parts: GeminiPart[] }[] = [];
  for (const message of options.messages) {
    if (message.role === "system") continue;
    const parts: GeminiPart[] = [];
    if (typeof message.content === "string") {
      if (message.content.trim()) parts.push({ text: message.content });
    } else {
      for (const part of message.content) {
        if (part.type === "text") {
          parts.push({ text: part.text });
        } else {
          parts.push({ inlineData: await resolveImageBytes(part.image_url.url) });
        }
      }
    }
    if (parts.length === 0) continue;
    contents.push({ role: message.role === "assistant" ? "model" : "user", parts });
  }

  const result = await callGemini(options.model, {
    contents,
    ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
    generationConfig: {
      maxOutputTokens: options.maxTokens ?? 4096,
      ...(options.temperature !== undefined ? { temperature: options.temperature } : {}),
      ...(options.json ? { responseMimeType: "application/json" } : {}),
    },
  });

  const candidate = result.candidates?.[0];
  const text = (candidate?.content?.parts ?? [])
    .filter(part => !part.thought)
    .map(part => part.text ?? "")
    .join("")
    .trim();
  if (!text) {
    const blocked = result.promptFeedback?.blockReason;
    throw new GeminiError(
      blocked ? "O modelo bloqueou esta solicitação por política de conteúdo" : "O modelo não retornou conteúdo",
      result.promptFeedback?.blockReasonMessage ?? `finishReason: ${candidate?.finishReason ?? "desconhecido"}`,
    );
  }
  return text;
}

/** Lista os modelos liberados para a chave — usado no diagnóstico da tela Marca. */
export async function geminiListModels(): Promise<string[]> {
  const key = (process.env.GEMINI_API_KEY ?? "").trim();
  if (!key) return [];
  const response = await fetch(`${GEMINI_API_BASE()}/models?pageSize=200`, {
    headers: { "x-goog-api-key": key },
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw friendlyGeminiError(text, response.status);
  }
  const payload = (await response.json()) as {
    models?: { name?: string; supportedGenerationMethods?: string[] }[];
  };
  return (payload.models ?? [])
    .filter(model => model.supportedGenerationMethods?.includes("generateContent"))
    .map(model => (model.name ?? "").replace(/^models\//, ""))
    .filter(Boolean);
}
