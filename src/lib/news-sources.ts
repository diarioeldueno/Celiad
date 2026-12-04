import type { NewsSource } from "./news-types";

const MAX_SOURCES = 12;
const MAX_TITLE_LENGTH = 180;

function trimTrailingPunctuation(value: string) {
  let url = value.trim();

  // Un punto o una coma al final de una frase no forman parte del enlace.
  url = url.replace(/[.,;:!?]+$/g, "");

  // Los paréntesis se conservan si están balanceados (Wikipedia los usa en
  // títulos como "Argentina_(película)"). Solo se quita el cierre sobrante.
  while (url.endsWith(")")) {
    const opens = (url.match(/\(/g) ?? []).length;
    const closes = (url.match(/\)/g) ?? []).length;
    if (closes <= opens) break;
    url = url.slice(0, -1).replace(/[.,;:!?]+$/g, "");
  }

  while (url.endsWith("]")) {
    const opens = (url.match(/\[/g) ?? []).length;
    const closes = (url.match(/\]/g) ?? []).length;
    if (closes <= opens) break;
    url = url.slice(0, -1).replace(/[.,;:!?]+$/g, "");
  }

  return url;
}

export function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function normalizeSourceUrl(value: string) {
  const url = trimTrailingPunctuation(value);

  if (!isHttpUrl(url)) return "";

  try {
    return new URL(url).toString();
  } catch {
    return "";
  }
}

export function sourceHost(value: string) {
  try {
    return new URL(value).hostname.replace(/^www\./i, "");
  } catch {
    return value;
  }
}

export function sourceTitleFromUrl(value: string) {
  return sourceHost(value) || "Fuente";
}

function cleanTitle(value: string) {
  return value
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_TITLE_LENGTH);
}

/**
 * Deja solamente enlaces http(s) reales, sin duplicados y con un título
 * legible. Se usa tanto para lo que devuelve la IA como para el formulario.
 */
export function sanitizeSources(value: unknown): NewsSource[] {
  if (!Array.isArray(value)) return [];

  const seen = new Set<string>();
  const sources: NewsSource[] = [];

  for (const item of value) {
    let rawUrl = "";
    let rawTitle = "";

    if (typeof item === "string") {
      rawUrl = item;
    } else if (item && typeof item === "object") {
      const candidate = item as Record<string, unknown>;
      rawUrl =
        typeof candidate.url === "string"
          ? candidate.url
          : typeof candidate.href === "string"
            ? candidate.href
            : "";
      rawTitle =
        typeof candidate.title === "string"
          ? candidate.title
          : typeof candidate.titulo === "string"
            ? candidate.titulo
            : "";
    }

    const url = normalizeSourceUrl(rawUrl);
    if (!url || seen.has(url)) continue;

    seen.add(url);
    sources.push({
      title: cleanTitle(rawTitle) || sourceTitleFromUrl(url),
      url,
    });

    if (sources.length >= MAX_SOURCES) break;
  }

  return sources;
}

export function extractUrls(value: string) {
  const matches = value.match(/https?:\/\/[^\s<>"']+/gi) ?? [];
  const seen = new Set<string>();
  const urls: string[] = [];

  for (const match of matches) {
    const url = normalizeSourceUrl(match);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    urls.push(url);
  }

  return urls;
}

/**
 * Acepta una URL por línea o el formato "Título | https://…". También admite
 * varias URLs separadas por espacios dentro de una misma línea.
 */
export function parseSourceLines(value: string): NewsSource[] {
  const candidates: NewsSource[] = [];

  for (const rawLine of value.replace(/\r\n/g, "\n").split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;

    const urls = extractUrls(line);
    if (urls.length === 0) continue;

    if (urls.length === 1 && line.includes("|")) {
      const title = line.slice(0, line.indexOf("|")).trim();
      candidates.push({ title, url: urls[0] });
      continue;
    }

    for (const url of urls) {
      candidates.push({ title: "", url });
    }
  }

  return sanitizeSources(candidates);
}

export function formatSourcesForForm(sources: NewsSource[]) {
  return sanitizeSources(sources)
    .map((source) => {
      const host = sourceHost(source.url);
      return source.title && source.title !== host
        ? `${source.title} | ${source.url}`
        : source.url;
    })
    .join("\n");
}

export function sourceDisplayTitle(source: NewsSource) {
  return source.title?.trim() || sourceTitleFromUrl(source.url);
}
