import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

export function PageHeader({
  eyebrow,
  title,
  accent,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  accent?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow ? (
          <p className="mb-2 text-[11px] font-bold tracking-[0.16em] text-ink/45 uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="display text-4xl text-ink sm:text-5xl">
          {title}
          {accent ? (
            <>
              {" "}
              <span className="brush serif-accent text-ink">
                <span>{accent}</span>
              </span>
            </>
          ) : null}
        </h1>
        {description ? (
          <p className="mt-3 text-sm leading-relaxed text-ink/60 sm:text-[15px]">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}

const STATUS_STYLE: Record<string, { label: string; className: string }> = {
  draft: { label: "Rascunho", className: "bg-ink/8 text-ink/70 border-ink/15" },
  generating: { label: "Gerando arte", className: "bg-flame/15 text-flame border-flame/40" },
  ready: { label: "Pronta", className: "bg-moss/15 text-moss border-moss/40" },
  approved: { label: "Aprovada", className: "bg-moss text-paper border-moss" },
  failed: { label: "Falhou", className: "bg-destructive/10 text-destructive border-destructive/30" },
};

export function StatusPill({ status, className }: { status: string; className?: string }) {
  const style = STATUS_STYLE[status] ?? STATUS_STYLE.draft;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold tracking-wide",
        style.className,
        className,
      )}
    >
      {status === "generating" ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
      {style.label}
    </span>
  );
}

export function FieldLabel({
  children,
  optional,
}: {
  children: ReactNode;
  optional?: boolean;
}) {
  return (
    <label className="mb-1.5 flex items-baseline gap-1.5 text-[12px] font-bold tracking-wide text-ink/70 uppercase">
      {children}
      {optional ? (
        <span className="text-[10px] font-medium tracking-normal text-ink/35 normal-case">
          opcional
        </span>
      ) : null}
    </label>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="paper grain flex flex-col items-center gap-3 px-6 py-14 text-center">
      {icon ? (
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-flame/12 text-flame">
          {icon}
        </div>
      ) : null}
      <h3 className="display text-xl text-ink">{title}</h3>
      <p className="max-w-md text-sm leading-relaxed text-ink/60">{description}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function MetaLine({ items }: { items: (string | null | undefined)[] }) {
  const visible = items.filter(Boolean) as string[];
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold tracking-wide text-ink/45 uppercase">
      {visible.map((item, index) => (
        <span key={item} className="flex items-center gap-2">
          {index > 0 ? <span className="text-ink/20">·</span> : null}
          {item}
        </span>
      ))}
    </p>
  );
}
