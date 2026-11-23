import { signedUrlForModel } from "./imageStorageService";
import { chatJSON, VISION_MODEL } from "./llmService";

export type ProductAnalysis = {
  category: string;
  productType: string;
  materials: string[];
  colors: string[];
  distinctiveDetails: string[];
  mustPreserve: string[];
  sceneIdeas: string[];
  suggestedSeal: string | null;
  visualTone: string;
  shortDescription: string;
};

const SYSTEM = `Você é um diretor de arte especializado em fotografia de produto para e-commerce.
Sua tarefa é ler a fotografia enviada e descrever o produto com precisão cirúrgica, para que outro modelo possa recriar a cena sem inventar nada.
Responda SOMENTE com um objeto JSON válido, sem comentários e sem cercas de markdown.`;

const SCHEMA_HINT = `{
  "category": "categoria comercial curta (ex.: Áudio, Beleza, Casa, Tecnologia, Moda)",
  "productType": "tipo exato do produto (ex.: fone over-ear bluetooth)",
  "materials": ["materiais visíveis"],
  "colors": ["cores reais do produto, com nome e tom"],
  "distinctiveDetails": ["detalhes que tornam este produto reconhecível"],
  "mustPreserve": ["elementos que NÃO podem ser alterados (logotipo do produto, formato, botões, textura, número de peças)"],
  "sceneIdeas": ["3 ideias de cenário coerentes com a categoria"],
  "suggestedSeal": "selo curto que combina com o produto ou null",
  "visualTone": "tom visual sugerido em uma frase",
  "shortDescription": "descrição do produto em uma frase, sem adjetivos publicitários"
}`;

export async function analyzeProductImage(options: {
  imageKey: string;
  productName: string;
  description?: string | null;
  features?: string | null;
}): Promise<ProductAnalysis | null> {
  try {
    const imageUrl = await signedUrlForModel(options.imageKey);
    const contextLines = [
      `Nome informado pelo lojista: ${options.productName}`,
      options.description ? `Descrição informada: ${options.description}` : null,
      options.features ? `Características informadas: ${options.features}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    const analysis = await chatJSON<ProductAnalysis>({
      model: VISION_MODEL,
      system: SYSTEM,
      maxTokens: 1600,
      user: [
        {
          type: "text",
          text: `Analise a fotografia de produto abaixo e devolve o JSON no formato pedido.\n\n${contextLines}\n\nFormato:\n${SCHEMA_HINT}`,
        },
        { type: "image_url", image_url: { url: imageUrl, detail: "high" } },
      ],
    });

    return normalizeAnalysis(analysis);
  } catch (error) {
    console.warn("[productAnalysis] falhou:", (error as Error).message);
    return null;
  }
}

function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map(item => (typeof item === "string" ? item.trim() : ""))
      .filter(item => item.length > 0)
      .slice(0, 8);
  }
  if (typeof value === "string" && value.trim()) return [value.trim()];
  return [];
}

function normalizeAnalysis(raw: Partial<ProductAnalysis>): ProductAnalysis {
  return {
    category: (raw.category ?? "Produto").toString().slice(0, 80),
    productType: (raw.productType ?? "produto").toString().slice(0, 120),
    materials: toStringArray(raw.materials),
    colors: toStringArray(raw.colors),
    distinctiveDetails: toStringArray(raw.distinctiveDetails),
    mustPreserve: toStringArray(raw.mustPreserve),
    sceneIdeas: toStringArray(raw.sceneIdeas),
    suggestedSeal:
      typeof raw.suggestedSeal === "string" && raw.suggestedSeal.trim()
        ? raw.suggestedSeal.trim().slice(0, 40)
        : null,
    visualTone: (raw.visualTone ?? "").toString().slice(0, 240),
    shortDescription: (raw.shortDescription ?? "").toString().slice(0, 300),
  };
}

export function parseStoredAnalysis(value: string | null): ProductAnalysis | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as ProductAnalysis;
  } catch {
    return null;
  }
}
