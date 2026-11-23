import { useEffect, useRef, useState } from "react";
import { Check, ImageUp, Loader2, Trash2, Cpu, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { PageHeader, FieldLabel } from "@/components/studio/ui";

const COLOR_FIELDS = [
  { key: "primaryColor", label: "Assinatura", hint: "Laranja da marca" },
  { key: "secondaryColor", label: "Base", hint: "Creme de fundo" },
  { key: "accentColor", label: "Tinta", hint: "Textos e contraste" },
  { key: "complementaryColor", label: "Complementar", hint: "Usada com parcimônia" },
] as const;

export default function Brand() {
  const utils = trpc.useUtils();
  const brand = trpc.brand.get.useQuery();
  const diagnostics = trpc.diagnostics.imageService.useQuery(undefined, { retry: false });
  const fileInput = useRef<HTMLInputElement>(null);

  const [brandName, setBrandName] = useState("");
  const [colors, setColors] = useState<Record<string, string>>({});
  const [typography, setTypography] = useState("");
  const [references, setReferences] = useState("");

  useEffect(() => {
    if (!brand.data) return;
    setBrandName(brand.data.brandName);
    setColors({
      primaryColor: brand.data.primaryColor,
      secondaryColor: brand.data.secondaryColor,
      accentColor: brand.data.accentColor,
      complementaryColor: brand.data.complementaryColor,
    });
    setTypography(brand.data.typographyPreferences ?? "");
    setReferences(brand.data.visualReferences ?? "");
  }, [brand.data]);

  const update = trpc.brand.update.useMutation({
    onSuccess: async () => {
      await utils.brand.get.invalidate();
      toast.success("Identidade atualizada. Os próximos prompts já usam esses valores.");
    },
    onError: error => toast.error(error.message),
  });

  const uploadLogo = trpc.brand.uploadLogo.useMutation({
    onSuccess: async () => {
      await utils.brand.get.invalidate();
      toast.success("Logotipo salvo. Ele será enviado como referência nas gerações.");
    },
    onError: error => toast.error(error.message),
  });

  const removeLogo = trpc.brand.removeLogo.useMutation({
    onSuccess: async () => {
      await utils.brand.get.invalidate();
      toast.success("Logotipo removido.");
    },
  });

  function handleLogo(file: File | undefined | null) {
    if (!file) return;
    if (!["image/png", "image/webp", "image/jpeg"].includes(file.type)) {
      toast.error("Use PNG (com transparência), WEBP ou JPG.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error("O arquivo passa de 8 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => uploadLogo.mutate({ imageDataUrl: String(reader.result) });
    reader.readAsDataURL(file);
  }

  function save() {
    update.mutate({
      brandName: brandName.trim() || "OpaAchei!!",
      primaryColor: colors.primaryColor,
      secondaryColor: colors.secondaryColor,
      accentColor: colors.accentColor,
      complementaryColor: colors.complementaryColor,
      typographyPreferences: typography.trim() || null,
      visualReferences: references.trim() || null,
    });
  }

  return (
    <div className="pb-8">
      <PageHeader
        eyebrow="Configurações"
        title="Identidade da"
        accent="marca"
        description="Tudo aqui entra no briefing enviado ao diretor de arte: paleta, personalidade tipográfica e logotipo como referência visual."
        action={
          <Button
            onClick={save}
            disabled={update.isPending}
            className="h-11 gap-2 rounded-full bg-flame px-5 text-paper shadow-[3px_3px_0_#d9542b] hover:bg-flame/90"
          >
            {update.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Salvar identidade
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="space-y-5">
          <section className="paper p-5">
            <h2 className="display mb-3 text-lg text-ink">Nome e logotipo</h2>
            <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
              <div>
                <FieldLabel>Nome da marca</FieldLabel>
                <Input value={brandName} onChange={event => setBrandName(event.target.value)} maxLength={160} />
                <p className="mt-1.5 text-[11px] leading-relaxed text-ink/45">
                  O nome aparece na peça quando a direção pedir assinatura da marca.
                </p>
              </div>
              <div>
                <FieldLabel>Logotipo</FieldLabel>
                <div
                  onClick={() => fileInput.current?.click()}
                  className="checker relative flex h-[74px] items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-ink/20 hover:border-flame/60"
                >
                  {brand.data?.logoUrl ? (
                    <img src={brand.data.logoUrl} alt="Logotipo" className="max-h-[62px] max-w-[150px] object-contain" />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-ink/40">
                      <ImageUp className="h-4 w-4" />
                      <span className="text-[10px] font-semibold">enviar PNG</span>
                    </div>
                  )}
                  {uploadLogo.isPending ? (
                    <div className="absolute inset-0 flex items-center justify-center bg-paper/80">
                      <Loader2 className="h-4 w-4 animate-spin text-flame" />
                    </div>
                  ) : null}
                </div>
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/png,image/webp,image/jpeg"
                  className="hidden"
                  onChange={event => handleLogo(event.target.files?.[0])}
                />
                {brand.data?.logoUrl ? (
                  <button
                    type="button"
                    onClick={() => removeLogo.mutate()}
                    className="mt-1 flex items-center gap-1 text-[10.5px] font-bold text-destructive"
                  >
                    <Trash2 className="h-3 w-3" /> remover
                  </button>
                ) : null}
              </div>
            </div>
            <p className="mt-3 rounded-lg bg-sand/60 px-3 py-2 text-[11px] leading-relaxed text-ink/55">
              O logotipo é enviado ao modelo como imagem de referência, com a instrução de reproduzir
              exatamente o arquivo original — sem redesenhar letras.
            </p>
          </section>

          <section className="paper p-5">
            <h2 className="display mb-3 text-lg text-ink">Paleta</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {COLOR_FIELDS.map(field => (
                <div key={field.key}>
                  <FieldLabel>{field.label}</FieldLabel>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={colors[field.key] ?? "#FFFFFF"}
                      onChange={event =>
                        setColors(current => ({ ...current, [field.key]: event.target.value.toUpperCase() }))
                      }
                      className="h-9 w-9 shrink-0 rounded-lg border border-ink/15 bg-transparent"
                      aria-label={field.label}
                    />
                    <Input
                      value={colors[field.key] ?? ""}
                      onChange={event =>
                        setColors(current => ({ ...current, [field.key]: event.target.value.toUpperCase() }))
                      }
                      maxLength={7}
                      className="h-9 font-mono text-[11.5px]"
                    />
                  </div>
                  <p className="mt-1 text-[10px] text-ink/40">{field.hint}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="paper p-5">
            <h2 className="display mb-3 text-lg text-ink">Direção da marca</h2>
            <div className="space-y-4">
              <div>
                <FieldLabel optional>Personalidade tipográfica</FieldLabel>
                <Textarea
                  value={typography}
                  onChange={event => setTypography(event.target.value)}
                  rows={3}
                  maxLength={2000}
                  className="resize-none"
                  placeholder="Grotesca moderna com pesos extra bold; serifa elegante apenas em acentos."
                />
              </div>
              <div>
                <FieldLabel optional>Referências visuais</FieldLabel>
                <Textarea
                  value={references}
                  onChange={event => setReferences(event.target.value)}
                  rows={3}
                  maxLength={4000}
                  className="resize-none"
                  placeholder="Estética de e-commerce moderno, pinceladas orgânicas, muita luz, nada corporativo."
                />
              </div>
            </div>
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <div className="paper p-4">
            <p className="mb-2 text-[10px] font-bold tracking-[0.14em] text-ink/45 uppercase">
              Prévia da paleta
            </p>
            <div className="overflow-hidden rounded-xl border border-ink/10">
              <div
                className="flex h-24 items-end p-3"
                style={{ background: colors.secondaryColor ?? "#FFF4E8" }}
              >
                <span
                  className="display text-xl leading-none"
                  style={{ color: colors.accentColor ?? "#242044" }}
                >
                  {brandName || "OpaAchei!!"}
                </span>
              </div>
              <div className="flex h-10">
                {[colors.primaryColor, colors.accentColor, colors.complementaryColor].map(color => (
                  <div key={color} className="flex-1" style={{ background: color }} />
                ))}
              </div>
            </div>
          </div>

          <div className="paper p-4">
            <div className="mb-2 flex items-center gap-2">
              <Cpu className="h-4 w-4 text-ink/45" />
              <p className="text-[10px] font-bold tracking-[0.14em] text-ink/45 uppercase">
                Motor de imagem
              </p>
            </div>
            {diagnostics.isLoading ? (
              <p className="text-[12px] text-ink/50">Verificando…</p>
            ) : diagnostics.data?.ok ? (
              <>
                <p className="flex items-center gap-1.5 text-[12.5px] font-bold text-moss">
                  <ShieldCheck className="h-3.5 w-3.5" /> Integração ativa
                </p>
                <ul className="mt-2 space-y-1">
                  {diagnostics.data.models.map(model => (
                    <li key={model} className="font-mono text-[10.5px] text-ink/50">
                      {model}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[10.5px] leading-relaxed text-ink/40">
                  A geração usa <strong>gemini-3-pro-image</strong>, com a foto do produto como
                  referência.
                </p>
                {diagnostics.data.lastFailure ? (
                  <div className="mt-2 rounded-lg border border-destructive/25 bg-destructive/8 px-2.5 py-2">
                    <p className="text-[10px] font-bold tracking-wide text-destructive uppercase">
                      última falha registrada
                    </p>
                    <p className="mt-0.5 text-[10.5px] leading-relaxed text-destructive/90">
                      {diagnostics.data.lastFailure.message.slice(0, 220)}
                    </p>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="text-[12px] leading-relaxed text-destructive">
                {diagnostics.data?.message ?? "Serviço de imagens não respondeu."}
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
