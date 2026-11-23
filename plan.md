# OpaAchei Studio — Plano de implementação

## 1. Proposta técnica objetiva

### 1.1 Stack efetiva (e por que difere do pedido original)

O pedido lista Next.js + Supabase (PostgreSQL) + Supabase Storage como "preferencial". O ambiente desta conta entrega infraestrutura gerenciada equivalente, com credenciais já provisionadas e sem custo de configuração externa. A troca preserva 100% do comportamento pedido:

| Pedido | Implementado | Observação |
| --- | --- | --- |
| Next.js + React + TypeScript | React 19 + TypeScript + Vite (SPA) + Express/tRPC | Mesmo modelo mental: páginas React, API no servidor, sem chave no browser |
| Next Server Actions / API Routes | tRPC + rotas Express (`/api/...`) | Serviços independentes no backend, validação com Zod |
| Tailwind + shadcn/ui | Tailwind 4 + shadcn/ui (já no starter) | Idêntico |
| Supabase/PostgreSQL | MySQL gerenciado + Drizzle ORM | Estruturas Products/Projects/Generations/BrandSettings/ProjectPages preservadas |
| Supabase Storage | Object storage da plataforma (`/manus-storage/<key>`) | Upload assinado, URLs estáveis, indexação no banco |
| API de geração/edição de imagens | `images.v1.ImageService` (modelo `gemini-3-pro-image`) | Geração real + edição com imagem de referência, já validado neste ambiente |
| API multimodal p/ análise de produto | LLM multimodal da plataforma (visão) | Análise de categoria, materiais, cores e detalhes a preservar |

Se depois você quiser migrar para Next.js/Supabase, a arquitetura em serviços permite trocar apenas a camada de dados/armazenamento.

### 1.2 Núcleo validado antes de codar

Teste real executado neste ambiente (não simulado): foto de produto → `ImageService/GenerateImage` com `MODEL_GEMINI_3_PRO_IMAGE` e a foto como `originalImages` produziu uma arte publicitária com tipografia desenhada pelo modelo, preço em destaque, pinceladas laranja e produto preservado. Também foi confirmado que o modelo respeita a proporção pedida no prompt (1:1 → 1024×1024; 9:16 → 768×1376).

Consequências técnicas:
- A IA desenha a tipografia (nada de overlay HTML/CSS/Canvas sobre a arte).
- A proporção vem do prompt; a peça é normalizada para 1080×1080 / 1080×1350 / 1080×1920 com `sharp` (cover + Lanczos), sem recortar texto graças à margem de segurança exigida no prompt.
- Resultado do `ImageService` não é ativo durável: cada imagem é enviada ao storage e indexada no banco.

### 1.3 Serviços (backend)

```
server/services/
  productAnalysisService.ts   → visão: categoria, materiais, cores, detalhes a preservar (cache no produto)
  promptBuilderService.ts     → monta o prompt de direção de arte (marca + produto + formato + estilo + instruções)
  imageGenerationService.ts   → GenerateImage com referências (foto + logo + páginas anteriores)
  imageEditingService.ts      → edição por comando usando a arte anterior como referência
  imageStorageService.ts      → upload/presign/URL assinada para uso como input do modelo
  generationHistoryService.ts → versões, aprovação, comparação, exportações
  renderService.ts            → normalização para dimensões exatas, PNG/JPEG
  carouselPlannerService.ts   → narrativa e continuidade visual entre páginas
  guardService.ts             → limites de geração, controle de custo, registro de falhas
```

### 1.4 Prompt como direção de arte (diferencial)

`promptBuilderService` não preenche template: ele monta um briefing de direção de arte com
(a) papel de diretor de arte, (b) canvas e margem de segurança, (c) ficha do produto + detalhes intocáveis,
(d) paleta e personalidade tipográfica da marca, (e) direção do estilo escolhido, (f) copy exata a ser desenhada,
(g) instruções livres do usuário, (h) **semente criativa**: arquétipo de composição sorteado por geração
(produto herói sangrado, recorte com tipografia gigante, split editorial, colagem 3D, moldura tipográfica…),
(i) regras negativas (sem marca d'água, sem texto extra, sem erro de grafia, sem cara de template).

### 1.5 Fluxo de geração

1. Produto (foto + dados) → análise de visão (cacheada).
2. Formato + estilo + instruções.
3. Briefing → prompt → `GenerateImage` com foto do produto (e logo, se houver).
4. Bytes → storage → `generations` (v1) + `projectPages`.
5. Normalização para dimensão final + pré-visualização no formato real.
6. Revisão: comandos em linguagem natural (usa a arte anterior como referência) → nova versão.
7. Aprovação, comparação de versões, exportação PNG/JPEG/ZIP.

### 1.6 Dados

`products`, `projects`, `generations`, `brand_settings`, `project_pages`, `exports` (+ `users` existente).
`ownerId` anulável em todas as tabelas para multiusuário futuro; políticas de acesso no backend.
Falha de integração é erro explícito — nunca sucesso simulado.

### 1.7 Identidade e experiência

- Base creme, laranja como assinatura, roxo como tinta, verde como acento.
- Estética de estúdio editorial: tipografia display expressiva, composições assimétricas, selos adesivos rotacionados, pinceladas orgânicas em SVG, textura de papel.
- Navegação enxuta (Início, Produtos, Criar, Projetos, Marca), fluxo de criação em 5 etapas sem formulário longo.
- Nada de dashboard genérico: o "palco" é a arte gerada.

## 2. Estrutura de arquivos

```
client/src/
  pages/Dashboard.tsx | Products.tsx | Create.tsx | Project.tsx | Projects.tsx | Brand.tsx
  components/studio/*   (ProductPicker, FormatPicker, StylePicker, ArtCard, VersionRail, ExportMenu…)
  components/brand/*    (Sticker, BrushUnderline, Wordmark)
  lib/trpc.ts, lib/format.ts, lib/download.ts
server/
  routers.ts            (products, projects, generations, brand, export)
  services/*            (acima)
  _core/imageGeneration.ts, storage.ts (starter, reaproveitados)
drizzle/schema.ts       (novas tabelas + migração)
shared/formats.ts       (formatos, estilos, presets)
```

## 3. Direção de design (escolhida)

**Estilo 1 — Ateliê neo-editorial brasileiro (probabilidade 0.62, escolhido)**
**Estilo 2 — Brutalismo tropical suave (0.24)**
**Estilo 3 — Editorial minimalista escandinavo (0.14)**

- **Movimento**: ateliê de publicidade contemporâneo + grid editorial suíço com papel quente.
- **Princípios**: a arte é o herói; contraste tipográfico extremo; assimetria intencional; cor com função.
- **Cores**: creme #FFF4E8 como papel; laranja #FF7043 como assinatura; roxo #242044 como tinta; verde #668C69 como acento raro.
- **Layout**: faixa lateral fina com navegação, hero assimétrico com título gigante sobreposto a blocos de cor, cartões fora do eixo.
- **Assinatura**: selos adesivos rotacionados, pincelada laranja como sublinhado, textura de grão sutil.
- **Interação**: ações com resposta imediata; geração mostra progresso narrado ("lendo o produto", "escolhendo tipografia"…), nunca tela vazia.
- **Animação**: entradas em stagger curto (framer-motion), reveal da arte com clip, hover elevando cartões 2px.
- **Tipografia**: display "Bricolage Grotesque"; texto "Manrope"; serifa itálica "Instrument Serif" para acentos.
- **Essência**: estúdio de publicidade com IA para afiliados que querem parecer grandes — ousado, prático, caloroso.
- **Voz**: "Sua foto entra. Campanha sai." / "A arte está pronta. Aprova ou pede ajuste?"
- **Marca**: wordmark "opaachei" em grotesca com o "!" como selo laranja; "studio" em serifa itálica.

## 4. Estado da validação (para retomada)

Modelo de imagem em uso: `MODEL_GEMINI_3_PRO_IMAGE` (`gemini-3-pro-image`), via
`$MANUS_API_URL/images.v1.ImageService/GenerateImage`, com a foto do produto em `originalImages`.
Modelos de texto: `gemini-3.8-flash` (análise de visão do produto) e `gemini-3.1-pro-preview`
(planejamento de carrossel).

Validações reais executadas: cadastro de produto com upload, análise de visão, geração 1:1
(1080×1080 após normalização), exportação PNG/JPEG, e a arte de exemplo do projeto 1.

Bloqueio atual: a conta atingiu o limite de uso do provedor (`failed_precondition: your account has
hit a usage exhausted`), tanto para geração de imagens quanto para os modelos de texto. Nada foi
simulado: as telas de falha mostram a mensagem real e o motivo. Depois da recarga, os fluxos de
carrossel (3 páginas, continuidade entre páginas) e de edição por comando devem ser exercitados de
ponta a ponta — o código desses caminhos já está implementado e coberto por tipos, mas a chamada
final ao provedor não pôde ser concluída.
