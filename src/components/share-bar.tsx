"use client";

import { useState } from "react";
import { buildXShareLink } from "@/lib/share-x";

type ShareBarProps = {
  url: string;
  title: string;
};

const buttonClass =
  "inline-flex cursor-pointer items-center justify-center border border-rule bg-white px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-zinc-600 transition-colors hover:border-brand hover:text-brand";

export function ShareBar({ url, title }: ShareBarProps) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);
  const xShare = buildXShareLink({ title, url });

  async function copyLink() {
    setCopyError(false);

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = url;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        textarea.remove();
      }

      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
      setCopyError(true);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-y border-rule py-3">
      <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">
        Compartir
      </span>

      <a
        href={`https://wa.me/?text=${encodedTitle}%20${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClass}
      >
        WhatsApp
      </a>
      <a
        href={xShare.href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Compartir en X"
        className={buttonClass}
      >
        X
      </a>
      <a
        href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClass}
      >
        Facebook
      </a>
      <button type="button" onClick={copyLink} className={buttonClass}>
        {copied ? "¡Enlace copiado!" : "Copiar enlace"}
      </button>

      <span aria-live="polite" className="sr-only">
        {copied ? "Enlace copiado al portapapeles." : ""}
        {copyError ? "No se pudo copiar el enlace." : ""}
      </span>
      {copyError && (
        <span role="alert" className="text-[11px] text-brand">
          Copiá el enlace desde la barra del navegador.
        </span>
      )}
    </div>
  );
}
