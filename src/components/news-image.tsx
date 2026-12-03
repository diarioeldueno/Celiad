/* eslint-disable @next/next/no-img-element */
import Image from "next/image";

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

  if (/^(https?:)?\/\//i.test(resolved)) {
    return (
      <img
        src={resolved}
        alt={alt}
        sizes={sizes}
        loading={preload ? "eager" : "lazy"}
        decoding="async"
        className={`absolute inset-0 h-full w-full object-cover ${className}`}
      />
    );
  }

  return (
    <Image
      src={resolved}
      alt={alt}
      fill
      preload={preload}
      sizes={sizes}
      className={className}
    />
  );
}
