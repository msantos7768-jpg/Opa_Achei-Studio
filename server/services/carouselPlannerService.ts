import { formatBRL, type ArtStyle } from "../../shared/formats";
import type { Product } from "../../drizzle/schema";
import { chatJSON, PLANNER_MODEL } from "./llmService";
import { parseStoredAnalysis } from "./productAnalysisService";
import type { PagePlan } from "./promptBuilderService";

const SYSTEM = `Você é diretor de arte e copywriter de uma agência brasileira.
Planeja carrosséis de Instagram que contam uma história comercial em poucas páginas, com hierarquia clara e textos curtos (o texto será desenhado por um modelo de imagem, então precisa ser curto e fácil de escrever).
Responda somente com JSON válido.`;

type PlanResponse = {
  pages?: Array<{
    role?: string;
    headline?: string;
    support?: string | null;
    bullets?: string[];
    showPrice?: boolean;
    cta?: string | null;
    artNote?: string | null;
  }>;
};

const ROLES = ["capa", "produto", "beneficios", "caracteristicas", "preco", "cta"];

function clamp(value: unknown, max: number): string {
  const text = typeof value === "string" ? value.trim() : "";
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

function fallbackPlan(product: Product, pagesCount: number): PagePlan[] {
  const featureItems = (product.features ?? "")
    .split(/[\n;•]+/)
    .map(item => item.trim())
    .filter(Boolean);
  const benefitItems = (product.benefits ?? "")
    .split(/[\n;•]+/)
    .map(item => item.trim())
    .filter(Boolean);

  const baseRoles = ["capa", "produto", "beneficios", "preco", "cta"];
  const pages: PagePlan[] = [];

  for (let index = 0; index < pagesCount; index += 1) {
    const role =
      index === pagesCount - 1 && pagesCount > 2
        ? "cta"
        : (baseRoles[Math.min(index, baseRoles.length - 1)] ?? "produto");

    if (role === "capa") {
      pages.push({
        pageNumber: index + 1,
        role,
        headline: product.name,
        showPrice: true,
        cta: null,
        artNote: "Capa de impacto: produto grande, preço legível e selo de oferta.",
      });
    } else if (role === "preco") {
      pages.push({
        pageNumber: index + 1,
        role,
        headline: "Oferta do dia",
        support: product.name,
        showPrice: true,
        cta: null,
        artNote: "Preço como protagonista absoluto, tipografia gigante.",
      });
    } else if (role === "beneficios") {
      pages.push({
        pageNumber: index + 1,
        role,
        headline: "Por que vale a pena",
        bullets: (benefitItems.length ? benefitItems : featureItems).slice(0, 3),
        showPrice: false,
        cta: null,
      });
    } else if (role === "cta") {
      pages.push({
        pageNumber: index + 1,
        role,
        headline: "Garanta o seu",
        showPrice: true,
        cta: "Link na bio",
        artNote: "Fechamento com chamada para ação clara e produto em destaque.",
      });
    } else {
      pages.push({
        pageNumber: index + 1,
        role: "produto",
        headline: product.name,
        bullets: featureItems.slice(0, 2),
        showPrice: false,
        cta: null,
      });
    }
  }
  return pages;
}

/**
 * Planeja a narrativa do carrossel. Se o modelo falhar, usa um plano
 * estrutural determinístico (a geração das imagens continua sendo real).
 */
export async function planCarousel(options: {
  product: Product;
  style: ArtStyle;
  pagesCount: number;
  instructions?: string | null;
}): Promise<PagePlan[]> {
  const { product, style, pagesCount } = options;
  const analysis = parseStoredAnalysis(product.analysis);

  const user = [
    `Produto: ${product.name}`,
    analysis?.productType ? `Tipo: ${analysis.productType}` : "",
    analysis?.category ? `Categoria: ${analysis.category}` : "",
    product.description ? `Descrição: ${product.description}` : "",
    product.features ? `Características: ${product.features}` : "",
    product.benefits ? `Benefícios: ${product.benefits}` : "",
    `Preço atual: ${formatBRL(product.currentPrice)}`,
    product.previousPrice ? `Preço anterior: ${formatBRL(product.previousPrice)}` : "",
    `Direção artística: ${style.label} — ${style.artDirection.slice(0, 220)}`,
    options.instructions ? `Pedido do cliente: ${options.instructions}` : "",
    `Quantidade de páginas: ${pagesCount}`,
    "",
    "Distribua os papéis entre: capa, produto, beneficios, caracteristicas, preco, cta — use apenas os que fizerem sentido para a quantidade de páginas.",
    "Regras: cada headline com no máximo 42 caracteres; no máximo 3 bullets de 30 caracteres; a primeira página é a capa (impacto máximo); a última deve fechar com chamada para ação.",
    "",
    'Formato da resposta: {"pages":[{"role":"capa","headline":"...","support":"...","bullets":["..."],"showPrice":true,"cta":"...","artNote":"orientação de composição para esta página"}]}',
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const result = await chatJSON<PlanResponse>({
      model: PLANNER_MODEL,
      system: SYSTEM,
      user,
      maxTokens: 1800,
    });

    const rawPages = Array.isArray(result.pages) ? result.pages : [];
    if (!rawPages.length) return fallbackPlan(product, pagesCount);

    const pages: PagePlan[] = [];
    for (let index = 0; index < pagesCount; index += 1) {
      const raw = rawPages[index];
      if (!raw) {
        pages.push({
          pageNumber: index + 1,
          role: index === pagesCount - 1 ? "cta" : "produto",
          headline: index === pagesCount - 1 ? "Garanta o seu" : product.name,
          showPrice: index === 0 || index === pagesCount - 1,
          cta: index === pagesCount - 1 ? "Link na bio" : null,
        });
        continue;
      }
      const role = ROLES.includes((raw.role ?? "").toLowerCase())
        ? (raw.role as string).toLowerCase()
        : index === 0
          ? "capa"
          : "produto";
      pages.push({
        pageNumber: index + 1,
        role,
        headline: clamp(raw.headline, 48) || product.name,
        support: raw.support ? clamp(raw.support, 70) : null,
        bullets: Array.isArray(raw.bullets)
          ? raw.bullets.map(item => clamp(item, 34)).filter(Boolean).slice(0, 3)
          : [],
        showPrice: raw.showPrice ?? ["capa", "preco", "cta"].includes(role),
        cta: raw.cta ? clamp(raw.cta, 28) : null,
        artNote: raw.artNote ? clamp(raw.artNote, 220) : null,
      });
    }
    return pages;
  } catch (error) {
    console.warn("[carouselPlanner] usando plano estrutural:", (error as Error).message);
    return fallbackPlan(product, pagesCount);
  }
}
