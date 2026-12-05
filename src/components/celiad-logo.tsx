import Image from "next/image";

type CeliadLogoProps = {
  className?: string;
  priority?: boolean;
  framed?: boolean;
};

/**
 * Logo oficial de CELIAD. La imagen es cuadrada; `object-contain` y las
 * dimensiones fijas evitan cualquier deformación en header, footer, impresión
 * y panel editorial.
 */
export function CeliadLogo({
  className = "h-14 w-14",
  priority = false,
  framed = false,
}: CeliadLogoProps) {
  const image = (
    <Image
      src="/logo-celiad.png"
      alt="CELIAD"
      width={1024}
      height={1024}
      priority={priority}
      className={`${className} object-contain`}
    />
  );

  if (!framed) return image;

  return <span className="inline-flex bg-white p-1.5">{image}</span>;
}
