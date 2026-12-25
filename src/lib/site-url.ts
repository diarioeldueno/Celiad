const FALLBACK_SITE_URL = "https://celiad.online";

function normalizeCandidate(value: string | undefined) {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return "";

  if (/^https?:\/\//i.test(trimmed)) return trimmed;

  // En Vercel las variables de dominio vienen sin protocolo. Para localhost
  // usamos http; para el resto, https.
  if (/^(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(trimmed)) {
    return `http://${trimmed}`;
  }

  return `https://${trimmed}`;
}

/**
 * URL pública del sitio, sin barra final.
 *
 * Prioridad:
 * 1. NEXT_PUBLIC_SITE_URL (configuración explícita)
 * 2. VERCEL_PROJECT_PRODUCTION_URL (dominio de producción de Vercel)
 * 3. VERCEL_URL (dominio del deployment actual)
 * 4. Dominio oficial https://celiad.online
 */
export function getSiteUrl() {
  const candidates = [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
  ];

  for (const candidate of candidates) {
    const value = normalizeCandidate(candidate);
    if (!value) continue;

    try {
      const url = new URL(value);
      const pathname = url.pathname.replace(/\/+$/, "");
      return `${url.origin}${pathname === "/" ? "" : pathname}`;
    } catch {
      // Si una variable está mal formada, probamos la siguiente.
    }
  }

  return FALLBACK_SITE_URL;
}

/** Host público sin protocolo, por ejemplo `celiad.online`. */
export function getSiteHost() {
  try {
    return new URL(getSiteUrl()).host;
  } catch {
    return new URL(FALLBACK_SITE_URL).host;
  }
}

export function absoluteUrl(pathname = "/") {
  return new URL(pathname, `${getSiteUrl()}/`).toString();
}

/**
 * Convierte rutas locales en URLs absolutas y deja intactas las URL http(s).
 * Se usa para imágenes de Open Graph, JSON-LD y sitemaps.
 */
export function toAbsoluteUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";

  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("//")) return `https:${trimmed}`;

  return absoluteUrl(trimmed.startsWith("/") ? trimmed : `/${trimmed}`);
}
