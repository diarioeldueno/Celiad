"use client";

/* eslint-disable @next/next/no-img-element */
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { isRealNewsImage } from "@/lib/news-image";

type NewsImageProps = {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
  preload?: boolean;
};

function MissingImage({
  alt,
  preload,
}: {
  alt: string;
  preload: boolean;
}) {
  return (
    <div
      role="img"
      aria-label={alt}
      data-image-missing="true"
      className="absolute inset-0 flex items-center justify-center bg-navy/95 px-4 text-center"
    >
      <span className="border border-white/20 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-white/75">
        {preload ? "Imagen no disponible" : "Sin imagen"}
      </span>
    </div>
  );
}

export function NewsImage({
  src,
  alt,
  sizes,
  className = "",
  preload = false,
}: NewsImageProps) {
  const resolved = src?.trim() ?? "";
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  // Si la imagen falló antes de que React hidratara, el evento `onError` ya
  // pasó y no se vuelve a disparar. Al montar revisamos el estado real del
  // elemento para no dejar un ícono roto en la nota.
  useEffect(() => {
    const node = imageRef.current;
    if (node?.complete && node.naturalWidth === 0) {
      setFailedSrc(resolved);
    }
  }, [resolved]);

  // Guardamos la URL que falló. Si el editor cambia la imagen, `failed` vuelve
  // a ser falso automáticamente y se intenta cargar la nueva.
  const failed = failedSrc === resolved;
  const isRemote = /^(https?:)?\/\//i.test(resolved);
  const imageAlt = alt?.trim() || "Imagen de la noticia";
  const mergedClass = className.includes("object-cover")
    ? className
    : `object-cover ${className}`.trim();
  const imageClass = `absolute inset-0 h-full w-full ${mergedClass}`;

  // Una nota sin imagen real no cae en una foto genérica de relleno: muestra
  // un estado editorial explícito.
  if (!isRealNewsImage(resolved) || failed) {
    return <MissingImage alt={imageAlt} preload={preload} />;
  }

  if (isRemote) {
    return (
      <img
        ref={imageRef}
        src={resolved}
        alt={imageAlt}
        sizes={sizes}
        loading={preload ? "eager" : "lazy"}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(resolved)}
        className={imageClass}
      />
    );
  }

  return (
    <Image
      ref={imageRef}
      src={resolved}
      alt={imageAlt}
      fill
      preload={preload}
      sizes={sizes}
      className={mergedClass}
      onError={() => setFailedSrc(resolved)}
    />
  );
}
