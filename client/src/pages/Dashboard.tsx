import { Link } from "wouter";
import { ArrowUpRight, Sparkles, Package, Layers, AlertTriangle, Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { PageHeader, StatusPill, EmptyState } from "@/components/studio/ui";
import { FORMATS, STYLES, formatBRL } from "../../../shared/formats";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

export default function Dashboard() {
  const products = trpc.products.list.useQuery();
  const projects = trpc.projects.list.useQuery();
  const brand = trpc.brand.get.useQuery();
  const diagnostics = trpc.diagnostics.imageService.useQuery(undefined, { retry: false });

  const recent = (projects.data ?? []).slice(0, 6);
  const productList = (products.data ?? []).slice(0, 8);
  const versions = (projects.data ?? []).reduce((total, project) => total + (project.pages?.length ?? 0), 0);

  return (
    <div className="pb-6">
      <PageHeader
        eyebrow={`${greeting()}, ${brand.data?.brandName ?? "OpaAchei!!"}`}
        title="Sua foto entra."
        accent="Campanha sai."
        description="Escolha o produto, o formato e a direção de arte. O modelo de imagem compõe a peça inteira — cenário, luz, tipografia e preço."
        action={
          <Link href="/criar">
            <Button className="h-12 gap-2 rounded-full bg-flame px-6 text-[15px] text-paper shadow-[4px_4px_0_#d9542b] hover:bg-flame/90">
              <Sparkles className="h-4 w-4" />
              Criar nova arte
            </Button>
          </Link>
        }
      />

      <div className="mb-8 grid gap-3 sm:grid-cols-3">
        <StatCard
          icon={<Package className="h-4 w-4" />}
          label="Produtos cadastrados"
          value={products.data?.length ?? 0}
          href="/produtos"
        />
        <StatCard
          icon={<Layers className="h-4 w-4" />}
          label="Projetos"
          value={projects.data?.length ?? 0}
          href="/projetos"
        />
        <StatCard
          icon={<Sparkles className="h-4 w-4" />}
          label="Artes geradas"
          value={versions}
          href="/projetos"
        />
      </div>

      {diagnostics.data && !diagnostics.data.ok ? (
        <div className="mb-8 flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/8 px-4 py-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <div className="text-[13px] leading-relaxed text-destructive">
            <strong>Integração de imagens indisponível.</strong>{" "}
            {diagnostics.data.message ?? "O serviço não respondeu."} Nenhuma arte será gerada até isso ser resolvido.
          </div>
        </div>
      ) : null}

      <section className="mb-10">
        <div className="mb-3 flex items-end justify-between">
          <h2 className="display text-2xl text-ink">Projetos recentes</h2>
          <Link href="/projetos" className="flex items-center gap-1 text-[12px] font-bold text-flame">
            ver todos <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {projects.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map(index => (
              <div key={index} className="paper h-64 shimmer" />
            ))}
          </div>
        ) : recent.length === 0 ? (
          <EmptyState
            icon={<Sparkles className="h-5 w-5" />}
            title="Nenhuma campanha ainda"
            description="Cadastre um produto e gere a primeira arte. Em menos de um minuto você vê a peça pronta no formato final."
            action={
              <Link href="/criar">
                <Button className="rounded-full bg-ink px-5 text-paper">Começar agora</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map(project => (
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
                        <span className="sticker">
                          {project.status === "failed" ? "falhou" : "gerando"}
                        </span>
                      </div>
                    )}
                    <div className="absolute top-2.5 left-2.5">
                      <StatusPill status={project.status} />
                    </div>
                  </div>
                  <div className="px-4 py-3">
                    <p className="truncate text-[14px] font-bold text-ink">{project.name}</p>
                    <p className="mt-0.5 text-[11px] font-semibold tracking-wide text-ink/45 uppercase">
                      {FORMATS[project.format as keyof typeof FORMATS]?.short ?? project.format} ·{" "}
                      {STYLES[project.artisticStyle as keyof typeof STYLES]?.label ??
                        project.artisticStyle}{" "}
                      · {project.pagesCount} pág.
                    </p>
                  </div>
                </article>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="mb-10">
        <div className="mb-3 flex items-end justify-between">
          <h2 className="display text-2xl text-ink">Seus produtos</h2>
          <Link href="/produtos" className="flex items-center gap-1 text-[12px] font-bold text-flame">
            gerenciar <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {productList.length === 0 ? (
          <EmptyState
            icon={<Package className="h-5 w-5" />}
            title="Cadastre o primeiro produto"
            description="Foto, nome e preço. O restante é contexto que a IA usa para escrever a peça."
            action={
              <Link href="/produtos">
                <Button variant="outline" className="rounded-full border-ink/25">
                  Cadastrar produto
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
            {productList.map(product => (
              <Link key={product.id} href={`/criar?produto=${product.id}`}>
                <div className="paper w-[190px] shrink-0 overflow-hidden transition-transform hover:-translate-y-0.5">
                  <img src={product.imageUrl} alt={product.name} className="h-[150px] w-full object-cover" />
                  <div className="px-3 py-2.5">
                    <p className="truncate text-[12.5px] font-bold text-ink">{product.name}</p>
                    <p className="text-[12px] font-semibold text-flame">{formatBRL(product.currentPrice)}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="paper grid gap-5 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Palette className="h-4 w-4 text-ink/50" />
            <p className="text-[11px] font-bold tracking-[0.14em] text-ink/45 uppercase">
              Identidade em uso
            </p>
          </div>
          <p className="display text-xl text-ink">{brand.data?.brandName ?? "OpaAchei!!"}</p>
          <p className="mt-1 max-w-lg text-[12.5px] leading-relaxed text-ink/55">
            {brand.data?.typographyPreferences ??
              "A paleta e a personalidade tipográfica abaixo entram em todos os prompts de geração."}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {[brand.data?.primaryColor, brand.data?.secondaryColor, brand.data?.accentColor, brand.data?.complementaryColor]
            .filter(Boolean)
            .map(color => (
              <div key={color} className="text-center">
                <div
                  className="h-11 w-11 rounded-xl border border-ink/15"
                  style={{ background: color! }}
                />
                <p className="mt-1 text-[9px] font-bold tracking-wide text-ink/40">{color}</p>
              </div>
            ))}
          <Link href="/marca">
            <Button variant="outline" size="sm" className="ml-1 rounded-full border-ink/25">
              editar
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  href,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  href: string;
}) {
  return (
    <Link href={href}>
      <div className="paper flex items-center gap-3 px-4 py-3.5 transition-transform hover:-translate-y-0.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-flame/12 text-flame">
          {icon}
        </span>
        <div>
          <p className="display text-2xl leading-none text-ink">{value}</p>
          <p className="mt-0.5 text-[11px] font-semibold tracking-wide text-ink/45 uppercase">{label}</p>
        </div>
      </div>
    </Link>
  );
}
