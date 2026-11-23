import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "wouter";
import {
  ArrowLeft,
  Check,
  Download,
  FileArchive,
  FileImage,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { ArtFrame } from "@/components/studio/ArtFrame";
import { StatusPill, MetaLine } from "@/components/studio/ui";
import { formatBRL } from "../../../shared/formats";
import { cn } from "@/lib/utils";

const STAGES = [
  "Lendo o produto na foto",
  "Decidindo a composição",
  "Escolhendo a tipografia",
  "Construindo cenário e luz",
  "Escrevendo preço e selo",
  "Finalizando a arte",
];

const COMMAND_EXAMPLES = [
  "Corrija o preço para R$ 129,90",
  "Aumente o destaque do título",
  "Troque a tipografia por uma mais sofisticada",
  "Dê mais destaque ao produto",
  "Remova os elementos decorativos do lado esquerdo",
  "Use mais laranja",
  "Altere a iluminação",
  "Crie uma composição completamente diferente",
];

export default function Project() {
  const params = useParams<{ id: string }>();
  const projectId = Number(params.id);
  const utils = trpc.useUtils();

  const detail = trpc.projects.detail.useQuery(
    { projectId },
    {
      enabled: Number.isInteger(projectId) && projectId > 0,
      refetchInterval: query => {
        const status = query.state.data?.project.status;
        return status === "generating" ? 3000 : false;
      },
    },
  );

  const [page, setPage] = useState(1);
  const [command, setCommand] = useState("");
  const [stageIndex, setStageIndex] = useState(0);

  const generating = detail.data?.project.status === "generating";

  useEffect(() => {
    if (!generating) return;
    const timer = setInterval(() => {
      setStageIndex(index => (index + 1) % STAGES.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [generating]);

  const pages = detail.data?.pages ?? [];
  const currentPage = pages.find(item => item.pageNumber === page) ?? pages[0];
  const versions = useMemo(
    () =>
      (detail.data?.versions ?? []).filter(
        item => item.pageNumber === (currentPage?.pageNumber ?? 1) && item.status === "success",
      ),
    [detail.data?.versions, currentPage?.pageNumber],
  );
  const currentGeneration = versions.find(item => item.id === currentPage?.generationId) ?? versions[0];
  const failed = (detail.data?.versions ?? []).find(item => item.status === "failed");

  const edit = trpc.projects.edit.useMutation({
    onSuccess: async () => {
      setCommand("");
      toast.success("Ajuste enviado para o diretor de arte.");
      await utils.projects.detail.invalidate({ projectId });
    },
    onError: error => toast.error(error.message),
  });

  const regenerate = trpc.projects.regenerate.useMutation({
    onSuccess: async () => {
      toast.success("Gerando uma nova alternativa.");
      await utils.projects.detail.invalidate({ projectId });
    },
    onError: error => toast.error(error.message),
  });

  const approve = trpc.projects.approve.useMutation({
    onSuccess: async () => {
      toast.success("Arte aprovada e registrada no histórico.");
      await utils.projects.detail.invalidate({ projectId });
      await utils.projects.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  const selectVersion = trpc.projects.selectVersion.useMutation({
    onSuccess: async () => {
      toast.success("Versão selecionada.");
      await utils.projects.detail.invalidate({ projectId });
    },
    onError: error => toast.error(error.message),
  });

  if (detail.isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-flame" />
      </div>
    );
  }

  if (!detail.data) {
    return (
      <div className="paper mx-auto mt-10 max-w-md p-8 text-center">
        <h2 className="display text-xl text-ink">Projeto não encontrado</h2>
        <p className="mt-2 text-[13px] text-ink/55">
          Ele pode ter sido excluído junto com o produto.
        </p>
        <Link href="/projetos">
          <Button className="mt-4 rounded-full bg-ink text-paper">Ver projetos</Button>
        </Link>
      </div>
    );
  }

  const { project, product, format, style } = detail.data;

  function download(type: "png" | "jpeg") {
    if (!currentGeneration) {
      toast.error("Nenhuma versão pronta para exportar.");
      return;
    }
    window.location.href = `/api/export/image?generationId=${currentGeneration.id}&type=${type}`;
    toast.success(`Exportando ${type === "png" ? "PNG" : "JPEG"} em ${format.ratioLabel}.`);
  }

  function downloadZip() {
    window.location.href = `/api/export/zip?projectId=${project.id}&type=png`;
    toast.success("Preparando o ZIP com todas as páginas.");
  }

  return (
    <div className="pb-10">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link href="/projetos" className="flex items-center gap-1.5 text-[12px] font-bold text-ink/50 hover:text-ink">
          <ArrowLeft className="h-3.5 w-3.5" /> projetos
        </Link>
        <div className="flex items-center gap-2">
          <StatusPill status={project.status} />
          {project.status !== "approved" && currentGeneration ? (
            <Button
              size="sm"
              onClick={() =>
                approve.mutate({ projectId: project.id, generationId: currentGeneration.id })
              }
              disabled={approve.isPending || generating}
              className="gap-1.5 rounded-full bg-moss text-paper hover:bg-moss/90"
            >
              <Check className="h-3.5 w-3.5" /> Aprovar arte
            </Button>
          ) : null}
        </div>
      </div>

      <header className="mb-6">
        <h1 className="display text-3xl text-ink sm:text-[38px]">{project.name}</h1>
        <MetaLine
          items={[
            format.label,
            format.ratioLabel,
            style.label,
            `${project.pagesCount} ${project.pagesCount > 1 ? "páginas" : "página"}`,
            new Date(project.createdAt).toLocaleDateString("pt-BR"),
          ]}
        />
      </header>

      {failed && project.status === "failed" ? (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/8 px-4 py-3">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <div className="text-[12.5px] leading-relaxed text-destructive">
            <strong>A geração falhou.</strong> {failed.errorMessage ?? "Erro não detalhado."}
            <br />
            Nada foi simulado: a arte não foi criada. Tente novamente ou ajuste as instruções.
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          {pages.length > 1 ? (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {pages.map(item => (
                <button
                  key={item.pageNumber}
                  type="button"
                  onClick={() => setPage(item.pageNumber)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-[11.5px] font-bold transition-colors",
                    item.pageNumber === (currentPage?.pageNumber ?? 1)
                      ? "border-ink bg-ink text-paper"
                      : "border-ink/15 bg-card/70 text-ink/55 hover:border-ink/35",
                  )}
                >
                  Página {item.pageNumber}
                  <span className="ml-1.5 font-medium opacity-60">{item.role}</span>
                </button>
              ))}
            </div>
          ) : null}

          <div className="paper p-2.5 sm:p-3">
            <ArtFrame
              imageUrl={currentPage?.imageUrl}
              ratio={format.ratio}
              width={format.width}
              height={format.height}
              generating={generating}
              failed={project.status === "failed" && !currentPage?.imageUrl}
              stageLabel={STAGES[stageIndex]}
              className="mx-auto max-h-[70vh] w-auto"
            />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="paper-flat p-4">
              <p className="mb-1 text-[10px] font-bold tracking-[0.14em] text-ink/45 uppercase">
                Conferência comercial
              </p>
              <p className="text-[13px] font-bold text-ink">{product?.name}</p>
              <p className="text-[12.5px] text-ink/60">
                {formatBRL(product?.currentPrice)}
                {product?.previousPrice ? (
                  <span className="ml-2 text-[11px] text-ink/35 line-through">
                    {formatBRL(product.previousPrice)}
                  </span>
                ) : null}
              </p>
              {product?.description ? (
                <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-relaxed text-ink/50">
                  {product.description}
                </p>
              ) : null}
              <p className="mt-2 text-[10.5px] leading-relaxed text-ink/40">
                Modelos podem errar letras. Confira a arte e peça a correção por comando — a IA
                reescreve a tipografia, nada é sobreposto.
              </p>
              <Link href="/produtos" className="mt-2 inline-block text-[11px] font-bold text-flame">
                corrigir dados do produto →
              </Link>
            </div>

            <div className="paper-flat p-4">
              <p className="mb-1 text-[10px] font-bold tracking-[0.14em] text-ink/45 uppercase">
                Exportar
              </p>
              <p className="mb-2 text-[11.5px] leading-relaxed text-ink/50">
                Arquivos na dimensão exata do formato, a partir da versão selecionada.
              </p>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => download("png")}
                  disabled={!currentGeneration}
                  className="gap-1.5 rounded-full border-ink/20"
                >
                  <FileImage className="h-3.5 w-3.5" /> PNG
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => download("jpeg")}
                  disabled={!currentGeneration}
                  className="gap-1.5 rounded-full border-ink/20"
                >
                  <Download className="h-3.5 w-3.5" /> JPEG
                </Button>
                {project.pagesCount > 1 ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={downloadZip}
                    className="gap-1.5 rounded-full border-ink/20"
                  >
                    <FileArchive className="h-3.5 w-3.5" /> ZIP
                  </Button>
                ) : null}
              </div>
              <p className="mt-2 text-[10.5px] text-ink/40">
                {(detail.data.exports ?? []).length} exportações registradas
              </p>
            </div>
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <div className="paper p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="display text-[17px] text-ink">Pedir ajuste</h2>
              <Sparkles className="h-4 w-4 text-flame" />
            </div>
            <p className="mb-2 text-[11.5px] leading-relaxed text-ink/50">
              Escreva como falaria com o designer. A arte atual vai como referência para o modelo.
            </p>
            <Textarea
              value={command}
              onChange={event => setCommand(event.target.value)}
              rows={3}
              maxLength={2000}
              placeholder="Ex.: corrija o preço para R$ 129,90 e aumente o título"
              className="resize-none text-[13px]"
            />
            <Button
              onClick={() =>
                edit.mutate({
                  projectId: project.id,
                  pageNumber: currentPage?.pageNumber ?? 1,
                  command: command.trim(),
                })
              }
              disabled={
                edit.isPending || generating || !currentGeneration || command.trim().length < 3
              }
              className="mt-2 w-full gap-2 rounded-full bg-flame text-paper shadow-[3px_3px_0_#d9542b] hover:bg-flame/90"
            >
              {edit.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Aplicar ajuste
            </Button>
            <div className="mt-3 flex flex-wrap gap-1">
              {COMMAND_EXAMPLES.slice(0, 4).map(example => (
                <button
                  key={example}
                  type="button"
                  onClick={() => setCommand(example)}
                  className="rounded-full border border-ink/12 px-2 py-1 text-[10.5px] font-semibold text-ink/55 hover:border-flame hover:text-flame"
                >
                  {example}
                </button>
              ))}
            </div>
            <Button
              variant="outline"
              onClick={() =>
                regenerate.mutate({
                  projectId: project.id,
                  pageNumber: currentPage?.pageNumber ?? 1,
                })
              }
              disabled={regenerate.isPending || generating}
              className="mt-2 w-full gap-2 rounded-full border-ink/20"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Gerar nova alternativa
            </Button>
          </div>

          <div className="paper p-4">
            <h2 className="display mb-2 text-[17px] text-ink">Histórico de versões</h2>
            {versions.length === 0 ? (
              <p className="text-[11.5px] text-ink/45">Nenhuma versão concluída ainda.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {versions.map(version => {
                  const active = version.id === currentGeneration?.id;
                  return (
                    <button
                      key={version.id}
                      type="button"
                      onClick={() =>
                        selectVersion.mutate({
                          projectId: project.id,
                          pageNumber: version.pageNumber,
                          generationId: version.id,
                        })
                      }
                      className={cn(
                        "group relative overflow-hidden rounded-lg border-2 transition-all",
                        active ? "border-flame" : "border-transparent hover:border-ink/25",
                      )}
                      title={`Versão ${version.version}`}
                    >
                      <img
                        src={version.generatedImageUrl ?? ""}
                        alt={`Versão ${version.version}`}
                        className="aspect-square w-full object-cover"
                      />
                      <span className="absolute bottom-0 left-0 right-0 bg-ink/70 py-0.5 text-center text-[9px] font-bold text-paper">
                        v{version.version}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            <p className="mt-2 text-[10.5px] leading-relaxed text-ink/40">
              Cada ajuste cria uma versão nova. A versão selecionada é a que vai para a exportação.
            </p>
          </div>

          <div className="paper-flat p-4">
            <p className="text-[10px] font-bold tracking-[0.14em] text-ink/45 uppercase">
              Direção usada
            </p>
            <p className="mt-1 text-[12px] font-bold text-ink">{style.label}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-ink/50">{style.artDirection.slice(0, 150)}…</p>
            {project.customInstructions ? (
              <p className="mt-2 rounded-lg bg-sand/70 px-2.5 py-2 text-[11px] leading-relaxed text-ink/60">
                “{project.customInstructions}”
              </p>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
