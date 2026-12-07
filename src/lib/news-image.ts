/**
 * Política de imágenes de CELIAD.
 *
 * Una nota publicada tiene que llevar una imagen real, tomada de la fuente o
 * de un archivo propio vinculado al hecho. No se aceptan placeholders, logos,
 * avatares ni stock genérico de relleno.
 */

const GENERIC_LOCAL_IMAGES = new Set([
  "/images/hero-congreso.jpg",
  "/images/politica.jpg",
  "/images/economia.jpg",
  "/images/deportes.jpg",
  "/images/sociedad.jpg",
  "/images/tecnologia.jpg",
  "/images/educacion.jpg",
  "/images/clima.jpg",
]);

const GENERIC_HOST_PATTERN =
  /(?:^|\.)(?:unsplash\.com|pexels\.com|pixabay\.com|placeholder\.com|placehold\.co|dummyimage\.com|lorempixel\.com|via\.placeholder\.com|gstatic\.com)$/i;

const GENERIC_NAME_PATTERN =
  /(?:^|[/_.-])(?:placeholder|default|generic|stock|dummy|sample|no[-_]?image|sin[-_]?imagen|logo|logos|favicon|icon|icons|sprite|avatar|pixel|spacer|blank|transparent|hero-congreso)(?:[/_.-]|$)/i;

export const REAL_IMAGE_REQUIRED_MESSAGE =
  "La nota necesita una imagen real de la fuente. No se aceptan placeholders, logos ni imágenes genéricas de relleno.";

export function isGenericNewsImage(value: string | null | undefined) {
  const src = value?.trim() ?? "";
  if (!src) return true;

  const withoutQuery = src.split(/[?#]/)[0].toLowerCase();
  if (GENERIC_LOCAL_IMAGES.has(withoutQuery)) return true;
  if (/logo-celiad|\/icon\.(?:png|jpe?g|webp|svg)$/i.test(withoutQuery)) {
    return true;
  }

  if (/^https?:\/\//i.test(src)) {
    try {
      const host = new URL(src).hostname;
      if (GENERIC_HOST_PATTERN.test(host)) return true;
    } catch {
      return true;
    }
  }

  return GENERIC_NAME_PATTERN.test(withoutQuery);
}

/**
 * Valida la forma de la URL, no que el archivo exista. La comprobación real
 * (HTTP, tipo de contenido y tamaño) se hace del lado del servidor en
 * `news-image-server.ts`.
 */
export function isRealNewsImage(value: string | null | undefined) {
  const src = value?.trim() ?? "";
  if (!src) return false;
  if (/^(?:data|blob|javascript):/i.test(src)) return false;
  if (src.startsWith("//")) return false;

  const isLocal = /^\/(?!\/)/.test(src);
  const isRemote = /^https?:\/\//i.test(src);
  if (!isLocal && !isRemote) return false;

  if (/\.(?:svg|ico)(?:[?#]|$)/i.test(src)) return false;
  if (/[?&](?:w|width)=(\d{1,3})(?:&|$)/i.test(src)) return false;

  return !isGenericNewsImage(src);
}
