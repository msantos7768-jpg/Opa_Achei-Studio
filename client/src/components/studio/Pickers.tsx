import { Check, Minus, Plus } from "lucide-react";
import { FORMAT_LIST, STYLE_LIST, type FormatKey, type StyleKey } from "../../../../shared/formats";
import { cn } from "@/lib/utils";

export function FormatPicker({
  value,
  onChange,
  pagesCount,
  onPagesChange,
}: {
  value: FormatKey;
  onChange: (value: FormatKey) => void;
  pagesCount: number;
  onPagesChange: (value: number) => void;
}) {
  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {FORMAT_LIST.map(format => {
          const active = value === format.key;
          const previewHeight = format.height / format.width;
          return (
            <button
              key={format.key}
              type="button"
              onClick={() => onChange(format.key)}
              className={cn(
                "group relative flex flex-col items-start gap-3 rounded-2xl border p-3.5 text-left transition-all",
                active
                  ? "border-ink bg-card shadow-[3px_3px_0_#242044]"
                  : "border-ink/12 bg-card/60 hover:-translate-y-0.5 hover:border-ink/30",
              )}
            >
              <div className="relative flex h-[92px] w-full items-center justify-center rounded-xl bg-sand/70">
                {format.carousel ? (
                  <>
                    <div className="absolute h-[64px] w-[52px] translate-x-3 rounded-[4px] border-2 border-ink/15 bg-card/60" />
                    <div className="absolute h-[64px] w-[52px] -translate-x-3 rounded-[4px] border-2 border-ink/15 bg-card/80" />
                  </>
                ) : null}
                <div
                  className={cn(
                    "relative rounded-[4px] border-2 transition-colors",
                    active ? "border-flame bg-flame/15" : "border-ink/25 bg-card",
                  )}
                  style={{
                    height: `${Math.min(86, 86 * (previewHeight / 1.78))}px`,
                    width: `${Math.min(86, 86 * (previewHeight / 1.78)) / previewHeight}px`,
                    aspectRatio: `${format.width} / ${format.height}`,
                  }}
                />
              </div>
              <div>
                <p className="text-[13px] font-bold text-ink">{format.label}</p>
                <p className="text-[11px] text-ink/50">{format.ratioLabel}</p>
              </div>
              {active ? (
                <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-flame text-paper">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {value === "carousel" ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink/12 bg-card/70 px-4 py-3">
          <div>
            <p className="text-[13px] font-bold text-ink">Páginas do carrossel</p>
            <p className="text-[11px] text-ink/50">
              A IA planeja a narrativa e mantém a continuidade visual entre as páginas.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onPagesChange(Math.max(2, pagesCount - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-ink/20 text-ink hover:bg-sand"
              aria-label="Menos páginas"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="display w-6 text-center text-xl text-ink">{pagesCount}</span>
            <button
              type="button"
              onClick={() => onPagesChange(Math.min(10, pagesCount + 1))}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-ink/20 text-ink hover:bg-sand"
              aria-label="Mais páginas"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function StylePicker({
  value,
  onChange,
}: {
  value: StyleKey;
  onChange: (value: StyleKey) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {STYLE_LIST.map(style => {
        const active = value === style.key;
        return (
          <button
            key={style.key}
            type="button"
            onClick={() => onChange(style.key)}
            className={cn(
              "relative flex flex-col gap-2.5 rounded-2xl border p-4 text-left transition-all",
              active
                ? "border-ink bg-card shadow-[3px_3px_0_#242044]"
                : "border-ink/12 bg-card/60 hover:-translate-y-0.5 hover:border-ink/30",
            )}
          >
            <div className="flex items-center gap-1.5">
              {style.palette.map(color => (
                <span
                  key={color}
                  className="h-3.5 w-3.5 rounded-full border border-ink/15"
                  style={{ background: color }}
                />
              ))}
            </div>
            <div>
              <p className="text-[14px] font-bold text-ink">{style.label}</p>
              <p className="mt-0.5 text-[12px] leading-snug text-ink/55">{style.tagline}</p>
            </div>
            {active ? (
              <span className="absolute top-3 right-3 flex h-5 w-5 items-center justify-center rounded-full bg-flame text-paper">
                <Check className="h-3 w-3" strokeWidth={3} />
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
