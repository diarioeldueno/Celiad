import Image from "next/image";

type CeliadLogoProps = {
  className?: string;
  priority?: boolean;
  framed?: boolean;
  /** Imagen a usar. El header conserva el logo histórico; el resto, el oficial. */
  src?: string;
  width?: number;
  height?: number;
};

/**
 * Logo de CELIAD. La imagen es cuadrada; `object-contain` y las dimensiones
 * fijas evitan cualquier deformación en header, footer, impresión y panel
 * editorial.
 */
export function CeliadLogo({
  className = "h-14 w-14",
  priority = false,
  framed = false,
  src = "/logo-celiad.png",
  width = 1024,
  height = 1024,
}: CeliadLogoProps) {
  const image = (
    <Image
      src={src}
      alt="CELIAD"
      width={width}
      height={height}
      priority={priority}
      className={`${className} object-contain`}
    />
  );

  if (!framed) return image;

  return <span className="inline-flex bg-white p-1.5">{image}</span>;
}
