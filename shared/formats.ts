/**
 * Formatos de publicação, estilos artísticos e arquétipos de composição.
 * Fonte única usada pelo servidor (prompts) e pelo cliente (interface).
 */

export type FormatKey = "square" | "vertical" | "story" | "carousel";

export type ArtFormat = {
  key: FormatKey;
  label: string;
  short: string;
  width: number;
  height: number;
  ratio: string;
  ratioLabel: string;
  useCase: string;
  carousel?: boolean;
};

export const FORMATS: Record<FormatKey, ArtFormat> = {
  square: {
    key: "square",
    label: "Post quadrado",
    short: "1:1",
    width: 1080,
    height: 1080,
    ratio: "1:1",
    ratioLabel: "1080 × 1080",
    useCase: "Publicação individual no feed",
  },
  vertical: {
    key: "vertical",
    label: "Post vertical",
    short: "4:5",
    width: 1080,
    height: 1350,
    ratio: "4:5",
    ratioLabel: "1080 × 1350",
    useCase: "Ocupa mais tela no feed",
  },
  story: {
    key: "story",
    label: "Story",
    short: "9:16",
    width: 1080,
    height: 1920,
    ratio: "9:16",
    ratioLabel: "1080 × 1920",
    useCase: "Stories e conteúdo vertical",
  },
  carousel: {
    key: "carousel",
    label: "Carrossel",
    short: "4:5 × páginas",
    width: 1080,
    height: 1350,
    ratio: "4:5",
    ratioLabel: "1080 × 1350 por página",
    useCase: "Sequência com narrativa visual",
    carousel: true,
  },
};

export const FORMAT_LIST: ArtFormat[] = [
  FORMATS.square,
  FORMATS.vertical,
  FORMATS.story,
  FORMATS.carousel,
];

export type StyleKey =
  | "minimalista"
  | "oferta"
  | "premium"
  | "divertido"
  | "editorial"
  | "premium3d";

export type ArtStyle = {
  key: StyleKey;
  label: string;
  tagline: string;
  artDirection: string;
  typography: string;
  palette: string[];
};

export const STYLES: Record<StyleKey, ArtStyle> = {
  minimalista: {
    key: "minimalista",
    label: "Minimalista",
    tagline: "Silêncio visual, produto no centro do mundo",
    artDirection:
      "Composição limpa com muito espaço negativo, pouquíssimos elementos, produto isolado e generoso, fundo em tom sólido ou degradê suave, uma única forma geométrica discreta no máximo. Nada de excesso de selos. O luxo está no vazio: margens amplas, alinhamento preciso, respiro entre os blocos de informação. Sombras suaves e difusas, luz ampla e uniforme.",
    typography:
      "Tipografia elegante e sóbria, com uma única família em dois pesos; título em peso leve ou médio com muito tracking, preço em corpo grande mas não gritante. Sem contornos, sem sombras pesadas, sem gradiente no texto.",
    palette: ["#FFF4E8", "#242044", "#FF7043"],
  },
  oferta: {
    key: "oferta",
    label: "Chamativo / Oferta",
    tagline: "Preço gigante, contraste alto, urgência",
    artDirection:
      "Composição dinâmica e inclinada, cores fortes e saturadas, explosão de formas (estrelas, raios, fitas, setas curvas), recortes diagonais e blocos de cor contrastantes. O preço ocupa área enorme e pode estar inclinado, recortado ou integrado a um bloco de cor. Selos de desconto, parcelamento e frete. Contraste elevado, produto com brilho e contorno para saltar do fundo.",
    typography:
      "Tipografia impactante: condensada extra bold, números gigantes, possibilidade de contorno grosso, sombra dura deslocada, texto em caixa alta, palavras-chave em cor contrastante. Pode sobrepor o produto.",
    palette: ["#FF7043", "#FFF4E8", "#242044"],
  },
  premium: {
    key: "premium",
    label: "Premium",
    tagline: "Estúdio, sofisticação, luz esculpida",
    artDirection:
      "Iluminação de estúdio com luz principal lateral e recorte sutil, fundo elegante em degradê profundo ou superfície nobre (pedra, linho, vidro fosco), reflexo suave sob o produto, profundidade de campo curta. Composição refinada, poucos elementos mas muito bem acabados, detalhes em dourado ou metálico discreto. Sensação de produto caro, calmo e desejável.",
    typography:
      "Tipografia sofisticada: serifada de alto contraste ou sans humanista com pesos leves e espaçamento amplo; título em caixa alta pequena com tracking largo, preço em serifa elegante. Nada de contorno nem sombra dura.",
    palette: ["#242044", "#FFF4E8", "#C9A227"],
  },
  divertido: {
    key: "divertido",
    label: "Divertido / Jovem",
    tagline: "Formas orgânicas, cor vibrando, bom humor",
    artDirection:
      "Formas orgânicas e arredondadas (bolhas, manchas, arcos, nuvens), cores vibrantes em blocos que se sobrepõem, elementos descontraídos como rabiscos, setas desenhadas à mão, estrelinhas e confete gráfico. Produto flutuando ou em movimento, sombra colorida. Composição assimétrica e energética, com camadas visíveis de recorte.",
    typography:
      "Tipografia expressiva e amigável: display arredondada ou grotesca pesada com inclinação leve, palavras em caixa alta e baixa misturadas, possibilidade de letras em cores alternadas e contorno grosso. Preço em adesivo ou balão.",
    palette: ["#FF7043", "#668C69", "#FFF4E8"],
  },
  editorial: {
    key: "editorial",
    label: "Editorial",
    tagline: "Cara de revista, grid quebrado de propósito",
    artDirection:
      "Aparência de página de revista: composição assimétrica com grid visível mas quebrado, produto recortado invadindo colunas, blocos de texto alinhados à esquerda, filetes finos, numeração e legendas pequenas, sobreposição de elementos e tipografia que atravessa a imagem. Fundo em papel quente ou fotografia tratada com grão. Hierarquia visual sofisticada com ar de reportagem de moda.",
    typography:
      "Tipografia expressiva e editorial: mistura de serifada display (itálico para acentos) com grotesca condensada para dados; título enorme quebrando em duas ou três linhas, entrelinha apertada, pequenas legendas em caixa alta com tracking largo.",
    palette: ["#FFF4E8", "#242044", "#FF7043", "#668C69"],
  },
  premium3d: {
    key: "premium3d",
    label: "Premium 3D Comercial",
    tagline: "Render publicitário, pinceladas, produto herói",
    artDirection:
      "Renderização tridimensional de nível publicitário: produto em primeiro plano com materiais realistas, iluminação de estúdio com reflexos e recorte, sombra de contato precisa e profundidade de campo curta. Fundo claro com pinceladas orgânicas de tinta, formas abstratas flutuantes (esferas, fitas, cápsulas), partículas suaves e degradês quentes. Composição sofisticada de e-commerce premium de tecnologia.",
    typography:
      "Tipografia expressiva desenhada em 3D: sans condensada extra bold com leve extrusão, sombra suave e brilho; preço grande integrado ao cenário, podendo ter leve perspectiva. Título com contorno fino e preenchimento em degradê.",
    palette: ["#FFF4E8", "#FF7043", "#242044"],
  },
};

export const STYLE_LIST: ArtStyle[] = Object.values(STYLES);

export function isStyleKey(value: string): value is StyleKey {
  return Object.prototype.hasOwnProperty.call(STYLES, value);
}

export function isFormatKey(value: string): value is FormatKey {
  return Object.prototype.hasOwnProperty.call(FORMATS, value);
}

/**
 * Arquétipos de composição. Um é sorteado a cada geração para que duas artes
 * do mesmo produto e estilo nunca saiam com a mesma estrutura.
 */
export const COMPOSITION_ARCHETYPES: { key: string; direction: string }[] = [
  {
    key: "hero-cutout",
    direction:
      "Produto herói recortado ocupando de 55% a 70% da área, apoiado sobre uma forma de cor sólida que sangra até a borda inferior; tipografia ancorada no topo, alinhada à esquerda, com o preço em corpo médio logo abaixo do título.",
  },
  {
    key: "type-wall",
    direction:
      "Parede tipográfica: o nome do produto repetido em escala gigante como textura de fundo, com o produto recortado por cima quebrando as letras; preço em corpo pequeno e preciso dentro de um selo circular.",
  },
  {
    key: "editorial-split",
    direction:
      "Divisão vertical assimétrica: 60% da imagem com o produto em ambiente construído (superfície, luz direcional) e 40% em bloco de cor chapada com o texto alinhado à esquerda e um filete fino separando as áreas.",
  },
  {
    key: "floating-3d",
    direction:
      "Produto flutuando levemente inclinado sobre fundo claro com pinceladas e formas abstratas em profundidade; tipografia grande sobreposta parcialmente ao produto, com sombra suave projetada no fundo.",
  },
  {
    key: "frame-poster",
    direction:
      "Moldura tipográfica: o texto forma uma moldura ao redor do produto (título no topo, benefícios nas laterais, preço no rodapé em barra de cor), com o produto centralizado respirando dentro do quadro.",
  },
  {
    key: "diagonal-burst",
    direction:
      "Composição diagonal agressiva: blocos de cor cortados em ângulo, produto em perspectiva saindo do canto, preço gigante inclinado atravessando a arte e selos de oferta sobrepostos nas bordas.",
  },
  {
    key: "magazine-cover",
    direction:
      "Capa de revista: produto sangrando na parte inferior, título em serifa gigante atrás do produto, linhas de apoio em corpo pequeno na lateral, marca no topo e um número de edição decorativo.",
  },
  {
    key: "stage-light",
    direction:
      "Palco de estúdio: produto sobre superfície com sombra longa e luz vindo do canto superior, fundo em degradê radial, tipografia centralizada abaixo com muito espaço entre letras e preço em corpo discreto porém contrastado.",
  },
];

export function pickArchetype(seed?: number) {
  const index =
    typeof seed === "number"
      ? Math.abs(Math.floor(seed)) % COMPOSITION_ARCHETYPES.length
      : Math.floor(Math.random() * COMPOSITION_ARCHETYPES.length);
  return COMPOSITION_ARCHETYPES[index];
}

/** Rótulos de status exibidos na interface. */
export const PROJECT_STATUS_LABEL: Record<string, string> = {
  draft: "Rascunho",
  generating: "Gerando",
  ready: "Pronta para revisão",
  approved: "Aprovada",
  failed: "Falhou",
};

export function formatBRL(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";
  const numeric = typeof value === "number" ? value : Number(String(value).replace(",", "."));
  if (!Number.isFinite(numeric)) return "";
  return numeric.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  });
}
