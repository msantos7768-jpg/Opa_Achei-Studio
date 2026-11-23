import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { ArrowLeft, ArrowRight, Check, Loader2, Plus, Sparkles, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { PageHeader } from "@/components/studio/ui";
import { ProductForm } from "@/components/studio/ProductForm";
import { FormatPicker, StylePicker } from "@/components/studio/Pickers";
import { FORMATS, STYLES, formatBRL, type FormatKey, type StyleKey } from "../../../shared/formats";
import { cn } from "@/lib/utils";

const STEPS = ["Produto", "Formato", "Estilo", "Instruções", "Gerar"];

const SUGGESTIONS = [
  "Destaque o preço em tamanho gigante",
  "Produto ocupando a maior parte da imagem",
  "Mais elementos em laranja",
  "Composição minimalista, com bastante respiro",
  "Iluminação cinematográfica",
  "Cenário tecnológico",
  "Tipografia mais expressiva",
  "Selo de frete grátis",
];

export default function Create() {
  const [, navigate] = useLocation();
  const search = useSearch();
  const utils = trpc.useUtils();
  const products = trpc.products.list.useQuery();
  const brand = trpc.brand.get.useQuery();

  const preselected = useMemo(() => {
    const params = new URLSearchParams(search);
    const value = Number(params.get("produto"));
    return Number.isInteger(value) && value > 0 ? value : null;
  }, [search]);

  const [step, setStep] = useState(0);
  const [productId, setProductId] = useState<number | null>(preselected);
  const [format, setFormat] = useState<FormatKey>("square");
  const [style, setStyle] = useState<StyleKey>("premium3d");
  const [pagesCount, setPagesCount] = useState(4);
  const [instructions, setInstructions] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    if (preselected) setProductId(preselected);
  }, [preselected]);

  useEffect(() => {
    const raw = new URLSearchParams(search).get("etapa");
    const value = Number(raw);
    if (Number.isInteger(value) && value >= 1 && value <= STEPS.length) {
      setStep(value - 1);
    }
  }, [search]);

  const product = (products.data ?? []).find(item => item.id === productId) ?? null;

  const start = trpc.projects.start.useMutation({
    onSuccess: async result => {
      await utils.projects.list.invalidate();
      toast.success("Arte em produção. Acompanhe o progresso.");
      navigate(`/projeto/${result.projectId}`);
    },
    onError: error => toast.error(error.message),
  });

  function next() {
    if (step === 0 && !product) {
      toast.error("Escolha ou cadastre um produto.");
      return;
    }
    setStep(value => Math.min(STEPS.length - 1, value + 1));
  }

  function generate() {
    if (!product) {
      toast.error("Escolha um produto.");
      return;
    }
    start.mutate({
      productId: product.id,
      format,
      style,
      pagesCount: format === "carousel" ? pagesCount : 1,
      instructions: instructions.trim() || null,
    });
  }

  return (
    <div className="pb-8">
      <PageHeader
        eyebrow="Nova criação"
        title="Monte o briefing,"
        accent="a IA dirige."
        description="Cinco passos curtos. Você decide o produto, o formato e a intenção; a composição é decisão do diretor de arte."
      />

      <ol className="mb-7 flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
        {STEPS.map((label, index) => {
          const done = index < step;
          const active = index === step;
          return (
            <li key={label} className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => index <= step && setStep(index)}
                className={cn(
                  "flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-bold transition-colors",
                  active
                    ? "border-ink bg-ink text-paper"
                    : done
                      ? "border-moss/40 bg-moss/12 text-moss"
                      : "border-ink/15 bg-card/60 text-ink/40",
                )}
              >
                <span
                  className={cn(
                    "flex h-4.5 w-4.5 items-center justify-center rounded-full text-[10px]",
                    active ? "bg-paper/20" : done ? "bg-moss text-paper" : "bg-ink/10",
                  )}
                >
                  {done ? <Check className="h-2.5 w-2.5" strokeWidth={4} /> : index + 1}
                </span>
                <span className={cn("whitespace-nowrap", active ? "inline" : "hidden sm:inline")}>
                  {label}
                </span>
              </button>
              {index < STEPS.length - 1 ? (
                <span className="hidden h-px w-4 shrink-0 bg-ink/15 sm:block" />
              ) : null}
            </li>
          );
        })}
      </ol>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          {step === 0 ? (
            <section className="paper p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="display text-xl text-ink">Qual produto vai para a arte?</h2>
                  <p className="text-[12.5px] text-ink/55">
                    Selecione um produto cadastrado ou envie uma foto nova agora.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setFormOpen(true)}
                  className="shrink-0 gap-1.5 rounded-full border-ink/25"
                >
                  <Plus className="h-3.5 w-3.5" /> Novo
                </Button>
              </div>

              {(products.data ?? []).length === 0 ? (
                <div className="rounded-xl border border-dashed border-ink/20 px-5 py-10 text-center">
                  <p className="text-[13px] text-ink/55">Nenhum produto cadastrado ainda.</p>
                  <Button onClick={() => setFormOpen(true)} className="mt-3 rounded-full bg-ink text-paper">
                    Cadastrar produto
                  </Button>
                </div>
              ) : (
                <div className="grid max-h-[520px] gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
                  {(products.data ?? []).map(item => {
                    const active = item.id === productId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setProductId(item.id)}
                        className={cn(
                          "flex items-center gap-3 rounded-xl border p-2.5 text-left transition-all",
                          active
                            ? "border-ink bg-sand/50 shadow-[2px_2px_0_#242044]"
                            : "border-ink/12 hover:border-ink/30",
                        )}
                      >
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-14 w-14 shrink-0 rounded-lg object-cover"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-bold text-ink">{item.name}</p>
                          <p className="text-[12px] font-semibold text-flame">
                            {formatBRL(item.currentPrice)}
                          </p>
                        </div>
                        {active ? (
                          <span className="ml-auto flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-flame text-paper">
                            <Check className="h-3 w-3" strokeWidth={3} />
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          ) : null}

          {step === 1 ? (
            <section className="paper p-5">
              <h2 className="display mb-1 text-xl text-ink">Formato da publicação</h2>
              <p className="mb-4 text-[12.5px] text-ink/55">
                A arte é entregue exatamente nesta dimensão, pronta para subir no Instagram.
              </p>
              <FormatPicker
                value={format}
                onChange={setFormat}
                pagesCount={pagesCount}
                onPagesChange={setPagesCount}
              />
            </section>
          ) : null}

          {step === 2 ? (
            <section className="paper p-5">
              <h2 className="display mb-1 text-xl text-ink">Direção artística</h2>
              <p className="mb-4 text-[12.5px] text-ink/55">
                Estilo é direção, não template: a composição muda a cada geração.
              </p>
              <StylePicker value={style} onChange={setStyle} />
            </section>
          ) : null}

          {step === 3 ? (
            <section className="paper p-5">
              <h2 className="display mb-1 text-xl text-ink">Instruções para o diretor de arte</h2>
              <p className="mb-4 text-[12.5px] text-ink/55">
                Escreva como você falaria com um designer. Estas instruções têm prioridade sobre o estilo.
              </p>
              <Textarea
                value={instructions}
                onChange={event => setInstructions(event.target.value)}
                rows={5}
                maxLength={2000}
                placeholder="Quero uma arte sofisticada, com o produto grande e o preço bem legível. Use mais laranja nas pinceladas e evite fundo escuro."
                className="resize-none"
              />
              <div className="mt-3 flex flex-wrap gap-1.5">
                {SUGGESTIONS.map(suggestion => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() =>
                      setInstructions(current =>
                        current.includes(suggestion)
                          ? current
                          : `${current ? `${current.replace(/\s+$/, "")}. ` : ""}${suggestion}`,
                      )
                    }
                    className="rounded-full border border-ink/15 bg-card px-2.5 py-1 text-[11px] font-semibold text-ink/65 transition-colors hover:border-flame hover:text-flame"
                  >
                    + {suggestion}
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          {step === 4 ? (
            <section className="paper overflow-hidden">
              <div className="border-b border-ink/10 bg-sand/50 px-5 py-4">
                <h2 className="display text-xl text-ink">Confira antes de gerar</h2>
                <p className="text-[12.5px] text-ink/55">
                  A geração usa créditos reais do modelo de imagem.
                </p>
              </div>
              <dl className="divide-y divide-ink/8">
                <SummaryRow label="Produto" value={product?.name ?? "—"} />
                <SummaryRow
                  label="Preço"
                  value={product ? formatBRL(product.currentPrice) : "—"}
                />
                <SummaryRow
                  label="Formato"
                  value={`${FORMATS[format].label} · ${FORMATS[format].ratioLabel}${
                    format === "carousel" ? ` · ${pagesCount} páginas` : ""
                  }`}
                />
                <SummaryRow label="Estilo" value={STYLES[style].label} />
                <SummaryRow label="Marca" value={brand.data?.brandName ?? "OpaAchei!!"} />
                <SummaryRow
                  label="Instruções"
                  value={instructions.trim() || "Sem instruções extras"}
                />
              </dl>
              <div className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[11.5px] leading-relaxed text-ink/50">
                  Você poderá pedir ajustes por comando e comparar versões depois.
                </p>
                <Button
                  onClick={generate}
                  disabled={start.isPending}
                  className="h-11 gap-2 rounded-full bg-flame px-6 text-paper shadow-[3px_3px_0_#d9542b] hover:bg-flame/90"
                >
                  {start.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Wand2 className="h-4 w-4" />
                  )}
                  Gerar arte
                </Button>
              </div>
            </section>
          ) : null}

          <div className="mt-4 flex items-center justify-between">
            <Button
              variant="ghost"
              onClick={() => setStep(value => Math.max(0, value - 1))}
              disabled={step === 0}
              className="gap-1.5 rounded-full"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Voltar
            </Button>
            {step < STEPS.length - 1 ? (
              <Button onClick={next} className="gap-1.5 rounded-full bg-ink px-5 text-paper">
                Continuar <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : null}
          </div>
        </div>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="paper overflow-hidden">
            <div className="flex items-center justify-between border-b border-ink/10 bg-sand/50 px-4 py-2.5">
              <p className="text-[10px] font-bold tracking-[0.14em] text-ink/45 uppercase">
                Prévia do briefing
              </p>
              <Sparkles className="h-3.5 w-3.5 text-flame" />
            </div>
            {product ? (
              <div>
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  className="aspect-square w-full object-cover"
                />
                <div className="space-y-2 px-4 py-3">
                  <p className="text-[13px] font-bold text-ink">{product.name}</p>
                  <p className="text-[12px] font-semibold text-flame">
                    {formatBRL(product.currentPrice)}
                  </p>
                  <div className="hairline my-1" />
                  <p className="text-[11px] leading-relaxed text-ink/55">
                    {FORMATS[format].label} · {STYLES[style].label}
                    {format === "carousel" ? ` · ${pagesCount} páginas` : ""}
                  </p>
                </div>
              </div>
            ) : (
              <div className="checker flex aspect-square items-center justify-center">
                <p className="max-w-[180px] text-center text-[12px] leading-relaxed text-ink/45">
                  Escolha um produto para ver a prévia do briefing.
                </p>
              </div>
            )}
          </div>
          <p className="mt-3 px-1 text-[11px] leading-relaxed text-ink/45">
            A IA recebe a foto original como referência e a instrução de preservar formato, cor e
            detalhes do produto.
          </p>
          <Link href="/produtos" className="mt-2 inline-block px-1 text-[11px] font-bold text-flame">
            gerenciar produtos →
          </Link>
        </aside>
      </div>

      <ProductForm
        open={formOpen}
        onOpenChange={setFormOpen}
        onSaved={saved => setProductId(saved.id)}
      />
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-3 px-5 py-3">
      <dt className="text-[10.5px] font-bold tracking-[0.1em] text-ink/40 uppercase">{label}</dt>
      <dd className="text-[13px] leading-relaxed text-ink/80">{value}</dd>
    </div>
  );
}
