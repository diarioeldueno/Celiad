"use client";

import { useState } from "react";
import type { InstagramAssetVariant, InstagramAssets } from "@/lib/instagram";

type InstagramAssetsPanelProps = {
  assets: InstagramAssets;
  isPublic: boolean;
};

const actionClass =
  "inline-flex items-center justify-center border border-rule bg-white px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-600 transition-colors hover:border-brand hover:text-brand";

const primaryActionClass =
  "inline-flex items-center justify-center bg-navy px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-white transition-colors hover:bg-brand";

async function copyText(value: string) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(value);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  textarea.remove();
  if (!copied) throw new Error("No se pudo copiar.");
}

function AssetPreview({
  variant,
  badges,
}: {
  variant: InstagramAssetVariant;
  badges: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col border border-rule bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-rule px-3 py-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand">
            {variant.label}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            {variant.width} × {variant.height} px · {variant.aspect}
          </p>
        </div>
        {badges}
      </div>

      <div className="flex h-[360px] items-center justify-center overflow-hidden bg-sand p-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={variant.path}
          alt={`Vista previa de ${variant.label.toLowerCase()} para Instagram (${variant.width} × ${variant.height})`}
          width={variant.width}
          height={variant.height}
          loading="lazy"
          className="max-h-full max-w-full border border-rule bg-paper object-contain shadow-sm"
        />
      </div>

      <div className="flex flex-wrap gap-2 border-t border-rule px-3 py-3">
        <a
          href={variant.downloadPath}
          className={primaryActionClass}
          download
        >
          Descargar PNG
        </a>
        <a
          href={variant.path}
          target="_blank"
          rel="noopener noreferrer"
          className={actionClass}
        >
          Abrir ↗
        </a>
      </div>
    </div>
  );
}

export function InstagramAssetsPanel({
  assets,
  isPublic,
}: InstagramAssetsPanelProps) {
  const [copied, setCopied] = useState<"caption" | "link" | null>(null);
  const [copyError, setCopyError] = useState(false);

  async function handleCopy(kind: "caption" | "link", value: string) {
    setCopyError(false);
    setCopied(null);

    try {
      await copyText(value);
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 2500);
    } catch {
      setCopyError(true);
    }
  }

  return (
    <section
      id="instagram"
      className="mt-10 scroll-mt-6 border-2 border-navy bg-white shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-4 sm:px-6">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-brand">
            Instagram
          </p>
          <h2 className="mt-1 font-serif text-2xl font-bold tracking-tight">
            Piezas listas para publicar
          </h2>
          <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-zinc-500">
            Se generan en simultáneo desde esta nota con el mismo diseño
            editorial: imagen arriba y bloque de título abajo. La historia
            respeta márgenes seguros arriba y abajo.
          </p>
        </div>
        <a
          href={assets.manifestPath}
          target="_blank"
          rel="noopener noreferrer"
          className={actionClass}
        >
          Ver manifiesto JSON ↗
        </a>
      </div>

      {!isPublic && (
        <p className="border-b border-amber-200 bg-amber-50 px-5 py-2.5 text-[11px] leading-relaxed text-amber-800 sm:px-6">
          Esta nota está oculta al público: las piezas solo se ven con tu sesión
          de administración.
        </p>
      )}

      <div className="p-5 sm:p-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <AssetPreview variant={assets.post} badges={<span className="border border-rule px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-zinc-500">Feed</span>} />
          <AssetPreview variant={assets.story} badges={<span className="border border-rule px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-zinc-500">Historia</span>} />
        </div>

        <div className="mt-6 border border-rule bg-paper">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule bg-white px-3 py-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink">
                Descripción del post
              </p>
              <p className="text-[11px] text-zinc-500">
                Bajada + llamado a la acción + link directo a la nota.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCopy("caption", assets.caption)}
              className={primaryActionClass}
            >
              {copied === "caption" ? "¡Caption copiado!" : "Copiar caption"}
            </button>
          </div>
          <pre className="whitespace-pre-wrap break-words px-3 py-3 font-sans text-sm leading-relaxed text-ink">
            {assets.caption}
          </pre>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCopy("link", assets.articleUrl)}
            className={actionClass}
          >
            {copied === "link" ? "¡Link copiado!" : "Copiar link de la nota"}
          </button>
          <a
            href={assets.articleUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={actionClass}
          >
            Ver nota publicada ↗
          </a>
          <span className="text-[11px] text-zinc-500">{assets.articleUrl}</span>
        </div>

        {copyError && (
          <p role="alert" className="mt-3 text-[11px] text-brand">
            No se pudo copiar automáticamente. Seleccioná el texto y copialo
            manualmente.
          </p>
        )}
      </div>
    </section>
  );
}
