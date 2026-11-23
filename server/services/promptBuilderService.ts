import { formatBRL, type ArtFormat, type ArtStyle } from "../../shared/formats";
import type { BrandSettings, Product } from "../../drizzle/schema";
import { parseStoredAnalysis, type ProductAnalysis } from "./productAnalysisService";

export type PagePlan = {
  pageNumber: number;
  role: string;
  headline: string;
  support?: string | null;
  bullets?: string[];
  showPrice?: boolean;
  cta?: string | null;
  artNote?: string | null;
};

export type CommercialCopy = {
  title: string;
  price: string | null;
  previousPrice: string | null;
  discount: string | null;
  seal: string | null;
  cta: string | null;
  bullets: string[];
  support: string | null;
};

const DEFAULT_CTA: Record<string, string> = {
  minimalista: "Saiba mais",
  oferta: "Aproveite agora",
  premium: "Descubra a coleção",
  divertido: "Corre que acaba",
  editorial: "Ver na loja",
  premium3d: "Compre agora",
};

function splitItems(value?: string | null): string[] {
  if (!value) return [];
  return value
    .split(/[\n;•]+/)
    .map(item => item.replace(/^[-–*\s]+/, "").trim())
    .filter(item => item.length > 0);
}

function shorten(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

export function discountLabel(product: Product): string | null {
  const current = Number(product.currentPrice);
  const previous = product.previousPrice ? Number(product.previousPrice) : null;
  if (!previous || !Number.isFinite(previous) || previous <= current) return null;
  const percent = Math.round((1 - current / previous) * 100);
  if (percent < 5) return null;
  return `${percent}% OFF`;
}

/**
 * Monta a copy exata que a IA deve desenhar. Poucos blocos de texto = mais
 * acerto tipográfico; a hierarquia continua sendo decisão da IA.
 */
export function buildCommercialCopy(
  product: Product,
  style: ArtStyle,
  page?: PagePlan | null,
): CommercialCopy {
  const bullets = splitItems(product.features)
    .concat(splitItems(product.benefits))
    .map(item => shorten(item, 34))
    .slice(0, 3);

  const discount = discountLabel(product);

  if (page) {
    const role = page.role.toLowerCase();
    const showPrice = page.showPrice ?? ["preco", "preço", "capa", "cta", "oferta"].some(key => role.includes(key));
    return {
      title: page.headline,
      price: showPrice ? formatBRL(product.currentPrice) : null,
      previousPrice:
        showPrice && product.previousPrice ? `de ${formatBRL(product.previousPrice)}` : null,
      discount: showPrice ? discount : null,
      seal: page.role.toLowerCase().includes("capa") ? discount : null,
      cta: page.cta ?? null,
      bullets: page.bullets?.slice(0, 3) ?? [],
      support: page.support ?? null,
    };
  }

  return {
    title: product.name,
    price: formatBRL(product.currentPrice),
    previousPrice: product.previousPrice ? `de ${formatBRL(product.previousPrice)}` : null,
    discount,
    seal: discount ?? "Destaque",
    cta: DEFAULT_CTA[style.key] ?? "Saiba mais",
    bullets,
    support: product.description ? shorten(product.description, 70) : null,
  };
}

function productBlock(product: Product, analysis: ProductAnalysis | null): string {
  const lines: string[] = [];
  lines.push(`Nome comercial: ${product.name}`);
  if (product.category || analysis?.category) {
    lines.push(`Categoria: ${product.category ?? analysis?.category}`);
  }
  if (analysis) {
    lines.push(`Tipo exato identificado na foto: ${analysis.productType}`);
    if (analysis.materials.length) lines.push(`Materiais visíveis: ${analysis.materials.join(", ")}`);
    if (analysis.colors.length) lines.push(`Cores reais do produto: ${analysis.colors.join(", ")}`);
    if (analysis.distinctiveDetails.length) {
      lines.push(`Detalhes que tornam o produto reconhecível: ${analysis.distinctiveDetails.join("; ")}`);
    }
    if (analysis.mustPreserve.length) {
      lines.push(`Intocável: ${analysis.mustPreserve.join("; ")}`);
    }
    if (analysis.sceneIdeas.length) {
      lines.push(`Cenários coerentes com a categoria: ${analysis.sceneIdeas.join(" | ")}`);
    }
  }
  if (product.description) lines.push(`Descrição do lojista: ${product.description}`);
  if (product.features) lines.push(`Características informadas: ${splitItems(product.features).join("; ")}`);
  if (product.benefits) lines.push(`Benefícios informados: ${splitItems(product.benefits).join("; ")}`);
  return lines.join("\n");
}

function brandBlock(brand: BrandSettings): string {
  const lines = [
    `Marca: ${brand.brandName}`,
    `Cor de assinatura (predominante): ${brand.primaryColor}`,
    `Cor de fundo/base: ${brand.secondaryColor}`,
    `Cor de tinta (textos e contraste): ${brand.accentColor}`,
    `Cor complementar (usar com parcimônia): ${brand.complementaryColor}`,
  ];
  if (brand.typographyPreferences) {
    lines.push(`Personalidade tipográfica da marca: ${brand.typographyPreferences}`);
  }
  if (brand.visualReferences) {
    lines.push(`Referências visuais da marca: ${brand.visualReferences}`);
  }
  return lines.join("\n");
}

function copyBlock(copy: CommercialCopy): string {
  const lines: string[] = ["Textos que DEVEM aparecer, com esta grafia exata:"];
  lines.push(`- Título: "${copy.title}"`);
  if (copy.price) lines.push(`- Preço: "${copy.price}"`);
  if (copy.previousPrice) lines.push(`- Preço anterior: "${copy.previousPrice}"`);
  if (copy.discount) lines.push(`- Percentual de desconto: "${copy.discount}"`);
  if (copy.seal) lines.push(`- Selo: "${copy.seal}"`);
  if (copy.cta) lines.push(`- Chamada para ação: "${copy.cta}"`);
  if (copy.support) lines.push(`- Linha de apoio: "${copy.support}"`);
  copy.bullets.forEach((bullet, index) => {
    lines.push(`- Benefício ${index + 1}: "${bullet}"`);
  });
  lines.push(
    "Não invente nenhum outro texto. Não repita palavras. Não escreva lorem ipsum, URLs, hashtags, preços alternativos ou textos de interface.",
  );
  return lines.join("\n");
}

export type BuildPromptInput = {
  product: Product;
  brand: BrandSettings;
  format: ArtFormat;
  style: ArtStyle;
  customInstructions?: string | null;
  archetype: { key: string; direction: string };
  hasLogo: boolean;
  variant: number;
  page?: PagePlan | null;
  pagesCount?: number;
  previousPageNote?: string | null;
};

/** Prompt de criação de uma arte nova (ou de uma página de carrossel). */
export function buildGenerationPrompt(input: BuildPromptInput): string {
  const { product, brand, format, style, archetype, page } = input;
  const analysis = parseStoredAnalysis(product.analysis);
  const copy = buildCommercialCopy(product, style, page);
  const pagesCount = input.pagesCount ?? 1;

  const sections: string[] = [];

  sections.push(
    `Você é diretor de arte sênior de publicidade brasileira e vai entregar a ARTE FINAL de uma campanha, pronta para publicar no Instagram. Nada de mockup, nada de rascunho, nada de interface: uma peça gráfica acabada.`,
  );

  sections.push(
    [
      "## ENTREGA",
      `Uma única imagem publicitária, proporção exata ${format.ratio} (${format.width} × ${format.height} px), preenchendo 100% do quadro, sem moldura, sem margem branca, sem borda arredondada e sem texto fora da área segura (deixe 6% de respiro em cada borda).`,
      `Formato: ${format.label} — ${format.useCase}.`,
      "A tipografia faz parte da arte: você desenha as letras como elemento gráfico, com a fonte, o peso, o contorno, a sombra e a inclinação que a composição pedir.",
    ].join("\n"),
  );

  const refs = [
    "## REFERÊNCIAS",
    "Referência 1 = fotografia real do produto enviada pelo lojista. É a ÚNICA fonte de verdade sobre o produto.",
  ];
  if (input.hasLogo) {
    refs.push(
      "Referência 2 = logotipo oficial da marca. Reproduza exatamente como está, sem redesenhar letras, sem trocar a fonte e sem alterar a cor; aplique pequeno e discreto (canto ou rodapé).",
    );
  }
  refs.push(
    "Você pode recortar o produto do fundo original, reposicionar, inclinar, criar sombra, reflexo e nova iluminação — mas o objeto em si precisa continuar sendo exatamente o mesmo produto da foto.",
  );
  sections.push(refs.join("\n"));

  sections.push(`## MARCA\n${brandBlock(brand)}`);

  sections.push(`## PRODUTO\n${productBlock(product, analysis)}`);

  sections.push(`## ${copyBlock(copy)}`);

  sections.push(
    `## DIREÇÃO DE ARTE — ESTILO "${style.label.toUpperCase()}"\n${style.artDirection}\n\nPersonalidade tipográfica deste estilo: ${style.typography}`,
  );

  sections.push(
    `## ARQUÉTIPO DE COMPOSIÇÃO DESTA VERSÃO (${archetype.key})\n${archetype.direction}\n\nSiga este arquétipo como ponto de partida estrutural, adaptando ao produto. Não repita a mesma estrutura de outras artes desta marca.`,
  );

  if (page) {
    const continuity = input.previousPageNote
      ? `\nEsta página faz parte de um carrossel e deve parecer da mesma campanha da página anterior (${input.previousPageNote}): mesma paleta, mesma família tipográfica, mesma lógica de luz e sombra. Mude apenas o enquadramento e a informação.`
      : "";
    sections.push(
      `## PÁGINA ${page.pageNumber} DE ${pagesCount} — PAPEL: ${page.role.toUpperCase()}\n${
        page.artNote ? `${page.artNote}\n` : ""
      }${continuity}`,
    );
  }

  if (input.customInstructions?.trim()) {
    sections.push(
      `## INSTRUÇÕES DIRETAS DO CLIENTE (prioridade alta)\n${input.customInstructions.trim()}\n\nAplique estas instruções combinando com o estilo e a marca; se houver conflito, o pedido do cliente vence.`,
    );
  }

  if (input.variant > 1) {
    sections.push(
      `## VARIAÇÃO\nEsta é a versão ${input.variant}. Entregue uma solução visual claramente diferente das anteriores (outro arquétipo, outro enquadramento, outra hierarquia), mantendo a identidade da marca.`,
    );
  }

  sections.push(
    [
      "## REGRAS INVIOLÁVEIS",
      "1. Não altere o produto: mesma forma, mesma cor, mesmas peças, mesmo logotipo do produto, mesmo número de componentes. Não invente funções, acessórios ou texturas que não existem na foto.",
      "2. Escreva os textos exatamente como fornecidos, em português do Brasil, com acentuação e pontuação corretas. Revise a grafia antes de finalizar.",
      "3. Não acrescente marca d'água, assinatura, data, número de pedido, moldura, ou qualquer texto não listado.",
      "4. Sem aparência de template: sem blocos genéricos de \"preço em caixa\", sem layout simétrico óbvio, sem ícones de estoque.",
      "5. A imagem deve ser fotográfica/renderizada em alta qualidade, sem artefatos, sem letras duplicadas e sem cortes no meio de palavras.",
      "6. Se algum texto não couber com legibilidade, reduza a quantidade de elementos decorativos — nunca corte ou distorça as letras.",
      "7. Legibilidade do título: se o produto cruzar o título, mantenha no mínimo 70% de cada letra visível. O preço deve ser lido sem esforço, mesmo de longe.",
      "8. Nada de texto espelhado, invertido, girado em 180°, ilegível ou escrito em idioma diferente do português.",
    ].join("\n"),
  );

  return sections.join("\n\n");
}

/** Prompt de edição: mantém a arte e aplica apenas o comando do usuário. */
export function buildEditPrompt(options: {
  command: string;
  product: Product;
  brand: BrandSettings;
  format: ArtFormat;
  style: ArtStyle;
  hasLogo: boolean;
  page?: PagePlan | null;
}): string {
  const analysis = parseStoredAnalysis(options.product.analysis);
  const copy = buildCommercialCopy(options.product, options.style, options.page ?? null);

  return [
    `Você é diretor de arte sênior e vai AJUSTAR uma arte publicitária já aprovada, mantendo o restante intacto.`,
    "",
    "## REFERÊNCIAS",
    "Referência 1 = a arte atual (é a base que deve ser preservada).",
    "Referência 2 = fotografia real do produto (fonte de verdade sobre o produto).",
    options.hasLogo ? "Referência 3 = logotipo oficial da marca." : "",
    "",
    `## PEDIDO DE AJUSTE (aplique exatamente isto)\n${options.command.trim()}`,
    "",
    "## O QUE NÃO PODE MUDAR",
    `- A proporção ${options.format.ratio} (${options.format.width} × ${options.format.height} px) e o preenchimento total do quadro.`,
    `- A identidade da marca: ${options.brand.brandName}, paleta ${options.brand.primaryColor} / ${options.brand.secondaryColor} / ${options.brand.accentColor} / ${options.brand.complementaryColor}, a menos que o pedido altere a cor.`,
    "- O produto continua sendo exatamente o mesmo da fotografia de referência.",
    "- Todo texto que já estava legível deve continuar legível, com a mesma grafia, exceto o que o pedido mandar corrigir.",
    "",
    "## TEXTOS CORRETOS DA PEÇA (use como conferência ao reescrever qualquer texto)",
    `- Título: "${copy.title}"`,
    copy.price ? `- Preço: "${copy.price}"` : "",
    copy.previousPrice ? `- Preço anterior: "${copy.previousPrice}"` : "",
    copy.discount ? `- Desconto: "${copy.discount}"` : "",
    copy.seal ? `- Selo: "${copy.seal}"` : "",
    copy.cta ? `- CTA: "${copy.cta}"` : "",
    copy.support ? `- Apoio: "${copy.support}"` : "",
    ...copy.bullets.map((bullet, index) => `- Benefício ${index + 1}: "${bullet}"`),
    "",
    "## REGRAS",
    "1. Entregue a peça final inteira (não um recorte, não um comparativo, não um antes/depois).",
    "2. Não acrescente textos, marcas d'água ou elementos que o pedido não citou.",
    "3. Revise a ortografia de todo texto visível antes de finalizar.",
    analysis?.mustPreserve.length
      ? `4. Preserve no produto: ${analysis.mustPreserve.join("; ")}.`
      : "",
  ]
    .filter(line => line !== "")
    .join("\n");
}
