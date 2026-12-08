type CeliadWordmarkProps = {
  /** Tamaño del nombre. Se controla con utilidades de Tailwind. */
  className?: string;
  /** Versión oscura para fondos claros y clara para fondos navy. */
  tone?: "dark" | "light";
  /** La bajada con las líneas finas que acompaña al logotipo. */
  tagline?: boolean;
  taglineClassName?: string;
};

/**
 * Logotipo tipográfico de CELIAD.
 *
 * Reproduce la marca original sin cargar una imagen: el nombre en serif de alto
 * contraste, el punto rojo y la bajada "Periodismo para leer el país" entre
 * líneas finas. Las imágenes de marca quedan reservadas para el favicon, los
 * metadatos y los datos estructurados.
 */
export function CeliadWordmark({
  className = "text-6xl",
  tone = "dark",
  tagline = true,
  taglineClassName = "",
}: CeliadWordmarkProps) {
  const nameColor = tone === "light" ? "text-white" : "text-ink";
  const taglineColor = tone === "light" ? "text-white/50" : "text-zinc-500";

  return (
    <span className="inline-flex flex-col items-center leading-none">
      <span className={`celiad-wordmark ${nameColor} ${className}`}>
        CELIAD
        <span aria-hidden="true" className="celiad-wordmark__dot" />
      </span>
      {tagline && (
        <span
          className={`mt-2 flex w-full items-center gap-2 text-[7px] font-medium uppercase tracking-[0.22em] sm:text-[9.5px] sm:tracking-[0.26em] ${taglineColor} ${taglineClassName}`}
        >
          <span
            aria-hidden="true"
            className="h-px flex-1 bg-current opacity-35"
          />
          <span className="whitespace-nowrap">
            Periodismo para leer el país
          </span>
          <span
            aria-hidden="true"
            className="h-px flex-1 bg-current opacity-35"
          />
        </span>
      )}
    </span>
  );
}
