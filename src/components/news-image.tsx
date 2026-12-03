"use client";

/* eslint-disable @next/next/no-img-element */
import Image from "next/image";
import { useState } from "react";

type NewsImageProps = {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
  preload?: boolean;
};

const FALLBACK_IMAGE = "/images/hero-congreso.jpg";

export function NewsImage({
  src,
  alt,
  sizes,
  className = "",
  preload = false,
}: NewsImageProps) {
  const resolved = src?.trim() || FALLBACK_IMAGE;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  // Guardamos la URL que falló. Si el editor cambia la imagen, `failed` vuelve
  // a ser falso automáticamente y se intenta cargar la nueva.
  const failed = failedSrc === resolved;
  const isRemote = /^(https?:)?\/\//i.test(resolved);
  const imageAlt = alt?.trim() || "Imagen ilustrativa de la nota";
  const imageClass = `absolute inset-0 h-full w-full object-cover ${className}`;

  if (failed) {
    return (
      <img
        src={FALLBACK_IMAGE}
        alt={imageAlt}
        sizes={sizes}
        loading={preload ? "eager" : "lazy"}
        decoding="async"
        data-image-fallback="true"
        className={imageClass}
      />
    );
  }

  if (isRemote) {
    return (
      <img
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
      src={resolved}
      alt={imageAlt}
      fill
      preload={preload}
      sizes={sizes}
      className={className}
      onError={() => setFailedSrc(resolved)}
    />
  );
}
