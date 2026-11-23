import { Link } from "wouter";
import { Layers, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { PageHeader, StatusPill, EmptyState } from "@/components/studio/ui";
import { FORMATS, STYLES } from "../../../shared/formats";

export default function Projects() {
  const projects = trpc.projects.list.useQuery();
  const list = projects.data ?? [];

  return (
    <div className="pb-6">
      <PageHeader
        eyebrow="Histórico"
        title="Seus"
        accent="projetos"
        description="Cada campanha guarda as versões, as exportações e o briefing que a IA usou."
        action={
          <Link href="/criar">
            <Button className="h-11 gap-2 rounded-full bg-flame px-5 text-paper shadow-[3px_3px_0_#d9542b] hover:bg-flame/90">
              <Sparkles className="h-4 w-4" /> Nova arte
            </Button>
          </Link>
        }
      />

      {projects.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map(index => (
            <div key={index} className="paper h-72 shimmer" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-5 w-5" />}
          title="Nenhum projeto ainda"
          description="Cada geração vira um projeto com histórico de versões. Comece pela primeira campanha."
          action={
            <Link href="/criar">
              <Button className="rounded-full bg-ink px-5 text-paper">Criar arte</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map(project => {
            const format = FORMATS[project.format as keyof typeof FORMATS] ?? FORMATS.square;
            const style = STYLES[project.artisticStyle as keyof typeof STYLES];
            return (
              <Link key={project.id} href={`/projeto/${project.id}`}>
                <article className="paper group overflow-hidden transition-transform hover:-translate-y-0.5">
                  <div className="relative aspect-[4/3] overflow-hidden bg-sand">
                    {project.coverImage ? (
                      <img
                        src={project.coverImage}
                        alt={project.name}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="checker flex h-full items-center justify-center">
                        <span className="sticker">{project.status === "failed" ? "falhou" : "gerando"}</span>
                      </div>
                    )}
                    <div className="absolute top-2.5 left-2.5">
                      <StatusPill status={project.status} />
                    </div>
                    {project.pages.length > 1 ? (
                      <div className="absolute bottom-2.5 right-2.5 rounded-md bg-ink/75 px-2 py-0.5 text-[10px] font-bold text-paper">
                        {project.pages.length} páginas
                      </div>
                    ) : null}
                  </div>
                  <div className="px-4 py-3">
                    <p className="truncate text-[14px] font-bold text-ink">{project.name}</p>
                    <p className="mt-0.5 text-[11px] font-semibold tracking-wide text-ink/45 uppercase">
                      {format.short} · {style?.label ?? project.artisticStyle} ·{" "}
                      {new Date(project.createdAt).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                </article>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
