import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FieldLabel } from "./ui";
import { ValueFormatAlert, type FormatIssue } from "./ValueFormatAlert";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { ImagePlus, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatMoneyInput, parseMoneyInput, productNameError } from "@shared/money";
import type { Product } from "../../../../drizzle/schema";
const MAX_BYTES = 12 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
type FieldKey = "name" | "currentPrice" | "previousPrice";
const FIELD_LABELS: Record<FieldKey, string> = {
name: "Nome do produto",
currentPrice: "Preço atual",
previousPrice: "Preço anterior",
};
const FIELD_ORDER: FieldKey[] = ["name", "currentPrice", "previousPrice"];
/** Mensagem de erro de um campo, ou undefined quando o valor está aceitável. */
function fieldError(key: FieldKey, value: string): string | undefined {
if (key === "name") return productNameError(value) ?? undefined;
if (key === "currentPrice") {
const result = parseMoneyInput(value, { required: true });
return result.ok ? undefined : result.error.message;
}
const result = parseMoneyInput(value);
return result.ok ? undefined : result.error.message;
}

export function ProductForm({
  open,
  onOpenChange,
  product,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product?: Product | null;
  onSaved?: (product: Product) => void;
}) {
  const utils = trpc.useUtils();
  const fileInput = useRef<HTMLInputElement>(null);

  const nameRef = useRef<HTMLInputElement>(null);
const currentPriceRef = useRef<HTMLInputElement>(null);
const previousPriceRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [currentPrice, setCurrentPrice] = useState("");
  const [previousPrice, setPreviousPrice] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [features, setFeatures] = useState("");
  const [benefits, setBenefits] = useState("");
  const [affiliateLink, setAffiliateLink] = useState("");
  const [notes, setNotes] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [alertOpen, setAlertOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(product?.name ?? "");
    setCurrentPrice(formatMoneyInput(product?.currentPrice));
    setPreviousPrice(formatMoneyInput(product?.previousPrice));
    setPreviewUrl(product?.imageUrl ?? null);
  setErrors({});
  setTouched({});
  setAlertOpen(false);
    setCategory(product?.category ?? "");
    setDescription(product?.description ?? "");
    setFeatures(product?.features ?? "");
    setBenefits(product?.benefits ?? "");
    setAffiliateLink(product?.affiliateLink ?? "");
    setNotes(product?.notes ?? "");
    setImageDataUrl(null);
    setPreviewUrl(product?.imageUrl ?? null);
  }, [open, product]);

  const create = trpc.products.create.useMutation({
    onSuccess: async created => {
      await utils.products.list.invalidate();
      toast.success("Produto cadastrado.");
      onSaved?.({
        ...created,
        createdAt: new Date(created.createdAt),
        updatedAt: new Date(created.updatedAt),
      });
      onOpenChange(false);
    },
    onError: error => toast.error(error.message),
  });

  const update = trpc.products.update.useMutation({
    onSuccess: async updated => {
      await utils.products.list.invalidate();
      toast.success("Produto atualizado.");
      onSaved?.({
        ...updated,
        createdAt: new Date(updated.createdAt),
        updatedAt: new Date(updated.updatedAt),
      });
      onOpenChange(false);
    },
    onError: error => toast.error(error.message),
  });

  const saving = create.isPending || update.isPending;

  function handleFile(file: File | undefined | null) {
    if (!file) return;
    if (!ACCEPTED.includes(file.type)) {
      toast.error("Use JPG, JPEG, PNG ou WEBP.");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("A imagem passa de 12 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      setImageDataUrl(result);
      setPreviewUrl(result);
    };
    reader.readAsDataURL(file);
  }

  function submit() {
    if (name.trim().length < 2) {
      toast.error("Informe o nome do produto.");
      return;
    }

    const currentPriceResult = parseMoneyInput(currentPrice, { required: true });
    if (!currentPriceResult.ok) {
      toast.error(currentPriceResult.error.message);
      return;
    }
    if (currentPriceResult.value === null) {
      toast.error("Informe o preço atual do produto.");
      return;
    }

    const previousPriceResult = parseMoneyInput(previousPrice);
    if (!previousPriceResult.ok) {
      toast.error(previousPriceResult.error.message);
      return;
    }

    if (!product && !imageDataUrl) {
      toast.error("Envie a fotografia do produto.");
      return;
    }

    const payload = {
      name: name.trim(),
      currentPrice: currentPriceResult.value,
      previousPrice: previousPriceResult.value,
      category: category.trim() || null,
      description: description.trim() || null,
      features: features.trim() || null,
      benefits: benefits.trim() || null,
      affiliateLink: affiliateLink.trim() || null,
      notes: notes.trim() || null,
      ...(imageDataUrl ? { imageDataUrl } : {}),
    };

    if (product) {
      update.mutate({ id: product.id, ...payload });
    } else {
      create.mutate(payload as Parameters<typeof create.mutate>[0]);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] w-[calc(100vw-2rem)] max-w-3xl overflow-y-auto rounded-2xl border-ink/15 bg-card p-0 sm:w-full">
        <div className="border-b border-ink/10 bg-sand/60 px-6 py-5">
          <DialogHeader>
            <DialogTitle className="display text-2xl text-ink">
              {product ? "Editar produto" : "Cadastrar produto"}
            </DialogTitle>
          </DialogHeader>
          <p className="mt-1 text-[13px] text-ink/55">
            Só a foto, o nome e o preço são obrigatórios. Quanto mais contexto, melhor a direção de arte.
          </p>
        </div>

        <div className="grid gap-5 px-6 py-5 sm:grid-cols-[220px_1fr]">
          <div>
            <FieldLabel>Fotografia</FieldLabel>
            <div
              onDragOver={event => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={event => {
                event.preventDefault();
                setDragging(false);
                handleFile(event.dataTransfer.files?.[0]);
              }}
              onClick={() => fileInput.current?.click()}
              className={`relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border-2 border-dashed transition-colors ${
                dragging ? "border-flame bg-flame/10" : "border-ink/20 bg-sand/50 hover:border-flame/60"
              }`}
            >
              {previewUrl ? (
                <>
                  <img src={previewUrl} alt="Prévia do produto" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={event => {
                      event.stopPropagation();
                      setPreviewUrl(null);
                      setImageDataUrl(null);
                      if (fileInput.current) fileInput.current.value = "";
                    }}
                    className="absolute top-2 right-2 rounded-full bg-ink/80 p-1 text-paper"
                    aria-label="Remover imagem"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </>
              ) : (
                <div className="flex flex-col items-center gap-2 px-4 text-center">
                  <ImagePlus className="h-6 w-6 text-ink/40" />
                  <p className="text-[12px] font-semibold text-ink/60">Arraste ou clique</p>
                  <p className="text-[10px] text-ink/40">JPG, PNG ou WEBP · até 12 MB</p>
                </div>
              )}
            </div>
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp"
              className="hidden"
              onChange={event => handleFile(event.target.files?.[0])}
            />
            <p className="mt-2 text-[11px] leading-relaxed text-ink/45">
              Fundo branco ou neutro funciona melhor. A IA recorta o produto e cria o cenário.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <FieldLabel>Nome do produto</FieldLabel>
              <Input
                value={name}
                onChange={event => setName(event.target.value)}
                placeholder="Fone Bluetooth JBL Tune 780NC"
                maxLength={200}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel>Preço atual</FieldLabel>
                <Input
                  value={currentPrice}
                  onChange={event => setCurrentPrice(event.target.value)}
                  placeholder="899,90"
                  inputMode="decimal"
                />
              </div>
              <div>
                <FieldLabel optional>Preço anterior</FieldLabel>
                <Input
                  value={previousPrice}
                  onChange={event => setPreviousPrice(event.target.value)}
                  placeholder="1.299,00"
                  inputMode="decimal"
                />
              </div>
            </div>

            <div>
              <FieldLabel optional>Categoria</FieldLabel>
              <Input
                value={category}
                onChange={event => setCategory(event.target.value)}
                placeholder="Áudio, beleza, casa…"
                maxLength={120}
              />
            </div>

            <div>
              <FieldLabel optional>Descrição</FieldLabel>
              <Textarea
                value={description}
                onChange={event => setDescription(event.target.value)}
                placeholder="Fone over-ear com cancelamento de ruído ativo e 30 h de bateria."
                rows={2}
                maxLength={4000}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <FieldLabel optional>Características</FieldLabel>
                <Textarea
                  value={features}
                  onChange={event => setFeatures(event.target.value)}
                  placeholder={"Bluetooth 5.3\n30 h de bateria\nANC híbrido"}
                  rows={3}
                  maxLength={4000}
                />
                <p className="mt-1 text-[10px] text-ink/40">Uma por linha. Até 3 viram texto na arte.</p>
              </div>
              <div>
                <FieldLabel optional>Benefícios</FieldLabel>
                <Textarea
                  value={benefits}
                  onChange={event => setBenefits(event.target.value)}
                  placeholder={"Silêncio no transporte\nConforto o dia todo"}
                  rows={3}
                  maxLength={4000}
                />
              </div>
            </div>

            <div>
              <FieldLabel optional>Link de afiliado</FieldLabel>
              <Input
                value={affiliateLink}
                onChange={event => setAffiliateLink(event.target.value)}
                placeholder="https://…"
                maxLength={1024}
              />
            </div>

            <div>
              <FieldLabel optional>Observações para a IA</FieldLabel>
              <Textarea
                value={notes}
                onChange={event => setNotes(event.target.value)}
                placeholder="Evitar fundo escuro; destacar o selo de frete grátis."
                rows={2}
                maxLength={2000}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-ink/10 bg-sand/40 px-6 py-4">
          <p className="hidden text-[11px] text-ink/45 sm:block">
            A foto é analisada por visão computacional para preservar os detalhes reais.
          </p>
          <div className="flex w-full gap-2 sm:w-auto">
            <Button variant="ghost" className="flex-1 sm:flex-none" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button
              onClick={submit}
              disabled={saving}
              className="flex-1 bg-flame text-paper shadow-[3px_3px_0_#d9542b] hover:bg-flame/90 sm:flex-none"
            >
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {product ? "Salvar alterações" : "Cadastrar produto"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
