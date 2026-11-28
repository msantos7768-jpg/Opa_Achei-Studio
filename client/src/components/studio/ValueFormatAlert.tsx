import { useEffect, useRef } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export type FormatIssue = { label: string; message: string };

export function ValueFormatAlert({
  open,
  title = "Formato de valor não aceito",
  description = "O produto não foi cadastrado. Corrija os campos abaixo e envie",
  issues,
  onClose,
}: {
  open: boolean;
  title?: string;
  description?: string;
  issues: FormatIssue[];
  onClose: () => void;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => buttonRef.current?.focus(), 30);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };

    window.addEventListener("keydown", onKeyDown, true);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown, true);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-ink/5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="value-format-title"
        aria-describedby="value-format-description"
        className="w-full max-w-md overflow-hidden rounded-2xl border border-ink/10 bg-paper"
      >
        <div className="flex items-start gap-3 border-b border-ink/10 bg-flame/10 px-5 py-4">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-flame/15 text-flame">
            <AlertTriangle className="h-4.5 w-4.5" />
          </span>
          <div>
            <h2 id="value-format-title" className="display text-xl leading-tight">
              {title}
            </h2>
            <p id="value-format-description" className="mt-1 text-[13px] leading-relaxed text-ink/70">
              {description}
            </p>
          </div>
        </div>

        <ul className="space-y-3 px-5 py-4">
          {issues.map((issue) => (
            <li
              key={`${issue.label}-${issue.message}`}
              className="rounded-xl bg-ink/[0.04] px-4 py-3"
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink/50">
                {issue.label}
              </p>
              <p className="mt-1 text-[13px] leading-relaxed font-semibold text-ink">
                {issue.message}
              </p>
            </li>
          ))}
        </ul>

        <div className="flex items-center justify-between gap-3 border-t border-ink/10 px-5 py-4">
          <p className="text-[11px] leading-snug text-ink/45">
            Exemplos aceitos: 899,90 · 1.299,00 · 1299.90
          </p>
          <Button
            ref={buttonRef}
            onClick={onClose}
            className="shrink-0 bg-flame text-paper shadow-[3px_3px_0_#d9542b]"
          >
            Corrigir
          </Button>
        </div>
      </div>
    </div>
  );}