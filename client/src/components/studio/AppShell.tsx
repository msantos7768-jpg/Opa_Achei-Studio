import { Link, useLocation } from "wouter";
import { Home, Sparkles, Package, Layers, Palette, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Início", icon: Home },
  { href: "/criar", label: "Nova arte", icon: Sparkles },
  { href: "/produtos", label: "Produtos", icon: Package },
  { href: "/projetos", label: "Projetos", icon: Layers },
  { href: "/marca", label: "Marca", icon: Palette },
];

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="group inline-flex items-baseline gap-1.5 select-none">
      <span
        className={cn(
          "display text-ink leading-none",
          compact ? "text-[22px]" : "text-[26px]",
        )}
      >
        opaachei
      </span>
      <span className="relative -ml-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-flame text-[13px] font-black text-paper shadow-[2px_2px_0_#d9542b]">
        !
      </span>
      <span className="serif-accent text-ink/60 text-lg leading-none">studio</span>
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [location] = useLocation();

  return (
    <div className="min-h-screen">
      <div className="mx-auto flex w-full max-w-[1500px] flex-col lg:flex-row">
        <aside className="sticky top-0 z-30 border-b border-ink/10 bg-paper/85 backdrop-blur-md lg:h-screen lg:w-[248px] lg:shrink-0 lg:border-r lg:border-b-0 lg:bg-transparent lg:backdrop-blur-none">
          <div className="flex items-center justify-between px-5 py-4 lg:flex-col lg:items-start lg:gap-10 lg:px-6 lg:py-7">
            <Wordmark />

            <nav className="hidden w-full flex-col gap-1 lg:flex">
              {NAV.map(item => {
                const active =
                  item.href === "/" ? location === "/" : location.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link key={item.href} href={item.href} className="rail-link" data-active={active}>
                    <Icon className="h-4 w-4" strokeWidth={2.2} />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-2 lg:hidden">
              <Link
                href="/criar"
                className="inline-flex items-center gap-1.5 rounded-full bg-flame px-3.5 py-2 text-xs font-bold text-paper shadow-[2px_2px_0_#d9542b]"
              >
                <Plus className="h-3.5 w-3.5" /> Nova arte
              </Link>
            </div>
          </div>

          <div className="hidden px-6 lg:block">
            <div className="paper-flat grain p-4">
              <p className="text-[10px] font-bold tracking-[0.14em] text-ink/45 uppercase">
                Direção de arte
              </p>
              <p className="mt-1.5 text-[13px] leading-snug text-ink/75">
                Quem compõe, escreve e desenha a tipografia é o modelo de imagem.
              </p>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-4 pt-5 pb-16 sm:px-6 lg:px-10 lg:pt-8">{children}</main>
      </div>

      <nav className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-ink/10 bg-paper/95 px-2 py-2 backdrop-blur-md lg:hidden">
        {NAV.map(item => {
          const active = item.href === "/" ? location === "/" : location.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-1 flex-col items-center gap-1 rounded-lg py-1.5 text-[10px] font-semibold",
                active ? "text-flame" : "text-ink/50",
              )}
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
