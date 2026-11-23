import { invokeLLM, type Message } from "../_core/llm";
import { GEMINI_TEXT_MODEL, GEMINI_VISION_MODEL, geminiChat, hasGeminiKey } from "./geminiClient";

/**
 * Modelos usados pela plataforma. Ambos vêm do catálogo do projeto
 * (GET /v1/models) e aceitam imagem na entrada.
 */
export const VISION_MODEL = hasGeminiKey() ? GEMINI_VISION_MODEL() : "gemini-3.8-flash";
export const PLANNER_MODEL = hasGeminiKey() ? GEMINI_TEXT_MODEL() : "gemini-3.1-pro-preview";

/**
 * Com a chave do Google presente, os modelos da plataforma são traduzidos para
 * os equivalentes do Gemini. Qualquer outro nome é respeitado como está.
 */
function translateModel(model: string): string {
  if (!hasGeminiKey()) return model;
  if (model === "gemini-3.8-flash") return GEMINI_VISION_MODEL();
  if (model === "gemini-3.1-pro-preview") return GEMINI_TEXT_MODEL();
  return model;
}

function stripFences(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith("```")) {
    return trimmed.replace(/^```[a-zA-Z]*\s*/, "").replace(/```$/, "").trim();
  }
  return trimmed;
}

function extractJson(text: string): string {
  const clean = stripFences(text);
  const start = clean.indexOf("{");
  const end = clean.lastIndexOf("}");
  if (start >= 0 && end > start) return clean.slice(start, end + 1);
  return clean;
}

export async function chatText(options: {
  model: string;
  messages: Message[];
  maxTokens?: number;
  temperature?: number;
}): Promise<string> {
  if (hasGeminiKey()) {
    return geminiChat({
      model: translateModel(options.model),
      messages: options.messages as Parameters<typeof geminiChat>[0]["messages"],
      maxTokens: options.maxTokens,
      temperature: options.temperature,
    });
  }
  const response = await invokeLLM({
    model: options.model,
    messages: options.messages,
    maxTokens: options.maxTokens ?? 4096,
    ...(options.temperature !== undefined ? { temperature: options.temperature } : {}),
  });

  const raw = response as unknown as {
    error?: { message?: string };
    choices?: { message?: { content?: unknown } }[];
  };
  if (raw.error) throw new Error(raw.error.message ?? "Falha na chamada do modelo");
  const content = raw.choices?.[0]?.message?.content;
  if (typeof content === "string" && content.trim()) return content;
  if (Array.isArray(content)) {
    const joined = content
      .map(part => (typeof part === "object" && part && "text" in part ? String(part.text) : ""))
      .join("")
      .trim();
    if (joined) return joined;
  }
  throw new Error("O modelo não retornou conteúdo");
}

/**
 * Pede uma resposta JSON. Se o modelo devolver texto com cercas de markdown,
 * o conteúdo é limpo antes da conversão.
 */
export async function chatJSON<T>(options: {
  model: string;
  system: string;
  user: Message["content"];
  maxTokens?: number;
}): Promise<T> {
  const text = await chatText({
    model: options.model,
    messages: [
      { role: "system", content: options.system },
      { role: "user", content: options.user },
    ],
    maxTokens: options.maxTokens ?? 3000,
  });
  try {
    return JSON.parse(extractJson(text)) as T;
  } catch {
    throw new Error("A resposta do modelo não era um JSON válido");
  }
}
