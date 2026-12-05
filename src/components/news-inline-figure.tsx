"use client";

/* eslint-disable @next/next/no-img-element */
import Image from "next/image";
import { useState } from "react";
import { InlineMarkup } from "@/components/inline-markup";

type NewsInlineFigureProps = {
  src: string;
  alt: string;
  caption?: string;
  sizes: string;
  className: string;
};

/**
 * Las imágenes intercaladas que no cargan se ocultan por completo, con su
 * epígrafe y su marco, para no dejar huecos ni íconos de imagen rota.
 */
export function NewsInlineFigure({
  src,
  alt,
  caption,
  sizes,
  className,
}: NewsInlineFigureProps) {
  const resolved = src?.trim() ?? "";
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!resolved || failedSrc === resolved) return null;

  const isRemote = /^(https?:)?\/\//i.test(resolved);
  const imageAlt = alt?.trim() || caption?.trim() || "Imagen de la nota";

  // Si el navegador ya intentó cargar la imagen antes de que React hidrate el
  // componente, el evento `error` se perdió. Al montar comprobamos si el
  // recurso quedó vacío para ocultar también ese caso.
  const checkBrokenImage = (node: HTMLImageElement | null) => {
    if (node?.complete && node.naturalWidth === 0) {
      setFailedSrc(resolved);
    }
  };

  return (
    <figure className={className}>
      <div className="relative aspect-[16/10] overflow-hidden bg-sand">
        {isRemote ? (
          <img
            ref={checkBrokenImage}
            src={resolved}
            alt={imageAlt}
            sizes={sizes}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFailedSrc(resolved)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <Image
            src={resolved}
            alt={imageAlt}
            fill
            sizes={sizes}
            className="object-cover"
            onError={() => setFailedSrc(resolved)}
          />
        )}
      </div>
      {caption ? (
        <figcaption className="flex gap-2 border-t border-rule px-4 py-3 text-xs leading-relaxed text-zinc-500">
          <span
            aria-hidden="true"
            className="mt-1.5 h-3 w-0.5 shrink-0 bg-brand"
          />
          <span>
            <InlineMarkup text={caption} />
          </span>
        </figcaption>
      ) : null}
    </figure>
  );
}
