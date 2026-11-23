import { useState } from "react";
import { ImageOff, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Moldura da arte: mantém a proporção real do formato escolhido, mostra a
 * imagem gerada ou um estado de espera narrado (nunca uma tela vazia).
 */
export function ArtFrame({
  imageUrl,
  ratio,
  width,
  height,
  generating,
  failed,
  stageLabel,
  className,
  alt = "Arte publicitária gerada",
}: {
  imageUrl?: string | null;
  ratio: string;
  width: number;
  height: number;
  generating?: boolean;
  failed?: boolean;
  stageLabel?: string;
  className?: string;
  alt?: string;
}) {
  const [loaded, setLoaded] = useState(false);
  const [broken, setBroken] = useState(false);
  const aspectRatio = `${width} / ${height}`;

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[18px] border border-ink/10 bg-sand",
        className,
      )}
      style={{ aspectRatio }}
    >
      {imageUrl && !broken ? (
        <>
          {!loaded ? (
            <div className="absolute inset-0 shimmer" aria-hidden />
          ) : null}
          <img
            src={imageUrl}
            alt={alt}
            onLoad={() => setLoaded(true)}
            onError={() => setBroken(true)}
            className={cn(
              "h-full w-full object-cover transition-opacity duration-500",
              loaded ? "opacity-100" : "opacity-0",
              loaded && "art-reveal",
            )}
          />
        </>
      ) : (
        <div className="checker absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
          {generating ? (
            <>
              <div className="relative flex h-14 w-14 items-center justify-center">
                <span className="absolute inset-0 rounded-full border-2 border-flame/25 border-t-flame spin-slow" />
                <Loader2 className="h-5 w-5 animate-spin text-flame" />
              </div>
              <p className="display max-w-[220px] text-[15px] leading-tight text-ink">
                {stageLabel ?? "A IA está compondo a arte"}
              </p>
              <p className="max-w-[240px] text-[11px] leading-relaxed text-ink/50">
                Isso leva de 20 a 60 segundos. Não feche esta página.
              </p>
            </>
          ) : failed ? (
            <>
              <div className="sticker">não gerada</div>
              <p className="max-w-[220px] text-[12px] leading-relaxed text-ink/55">
                A geração falhou. Veja o motivo acima e tente de novo.
              </p>
            </>
          ) : broken ? (
            <>
              <ImageOff className="h-6 w-6 text-ink/35" />
              <p className="text-[12px] font-semibold text-ink/55">
                A prévia não carregou. Recarregue a página.
              </p>
            </>
          ) : (
            <>
              <div className="sticker">aguardando arte</div>
              <p className="max-w-[220px] text-[12px] leading-relaxed text-ink/50">
                A prévia aparece aqui assim que a primeira versão for gerada.
              </p>
            </>
          )}
        </div>
      )}

      <div className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-ink/75 px-2 py-0.5 text-[10px] font-bold tracking-wider text-paper uppercase backdrop-blur">
        {ratio} · {width}×{height}
      </div>
    </div>
  );
}
