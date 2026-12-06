import { getDateKey } from "./format";
import { analyzeImpact, meetsAutoPublishThreshold } from "./impact-score";
import { isRealNewsImage, REAL_IMAGE_REQUIRED_MESSAGE } from "./news-image";
import { validateNewsImage } from "./news-image-server";
import { createNews, getNews } from "./news";
import type { NewsArticle, NewsSource } from "./news-types";

/**
 * Efemérides y archivo del día.
 *
 * La fuente es la página de Wikipedia del día. De ahí salen los hechos, los
 * nacimientos y las fallecimientos con su año. Las fotos se piden a la API de
 * Wikimedia y se validan antes de publicar: si no hay una imagen real, la nota
 * no se crea.
 */

const WIKI_API = "https://es.wikipedia.org/w/api.php";
const WIKI_USER_AGENT =
  "CELIAD/1.0 (edición diaria; contacto@celiad.com)";
const WIKI_TIMEOUT_MS = 15_000;
const EFEMERIDES_CATEGORY = "Informes especiales" as const;
const MAX_EVENTS = 14;
const MAX_BIRTHS = 8;
const MAX_DEATHS = 6;
const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

const ARGENTINA_HISTORY_PATTERN =
  /argentina|argentino|argentinos|buenos aires|cordoba|rosario|mendoza|patagonia|malvinas|conurbano|pampa|salta|tucuman|santa fe|corrientes|entre rios|chaco|misiones|jujuy|la rioja|san juan|san luis|neuquen|rio negro|chubut|tierra del fuego/i;

type WikiEntry = {
  year: number;
  text: string;
  links: string[];
};

type WikiImage = {
  source: string;
  width?: number;
  height?: number;
};

type WikiPage = {
  title: string;
  extract?: string;
  thumbnail?: WikiImage;
  original?: WikiImage;
};

type WikiQueryResponse = {
  query?: {
    pages?: WikiPage[];
  };
};

type DraftNote = {
  title: string;
  volanta: string;
  excerpt: string;
  body: string;
  image: string;
  imageReferer: string;
  sources: NewsSource[];
};

export type EfemeridesItemReport = {
  status: "created" | "skipped" | "error";
  title: string;
  slug?: string;
  score?: number;
  reason?: string;
};

export type EfemeridesReport = {
  dateKey: string;
  created: number;
  skipped: number;
  failed: number;
  items: EfemeridesItemReport[];
};

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function decodeEntities(value: string) {
  const named: Record<string, string> = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " ",
    aacute: "á",
    eacute: "é",
    iacute: "í",
    oacute: "ó",
    uacute: "ú",
    ntilde: "ñ",
    uuml: "ü",
    Aacute: "Á",
    Eacute: "É",
    Iacute: "Í",
    Oacute: "Ó",
    Uacute: "Ú",
    Ntilde: "Ñ",
    laquo: "«",
    raquo: "»",
    ldquo: "“",
    rdquo: "”",
    lsquo: "‘",
    rsquo: "’",
    mdash: "—",
    ndash: "–",
    hellip: "…",
  };

  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) =>
      String.fromCodePoint(Number.parseInt(dec, 10)),
    )
    .replace(/&([a-z][a-z0-9]+);/gi, (match, name: string) =>
      named[name] ?? named[name.toLowerCase()] ?? match,
    );
}

function stripWikiMarkup(value: string) {
  return decodeEntities(
    value
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<ref\b[^>]*\/>/gi, " ")
      .replace(/<ref\b[^>]*>[\s\S]*?<\/ref>/gi, " ")
      .replace(/\{\{esd\}\}/gi, " ")
      .replace(/\{\{[^{}]*\}\}/g, " ")
      .replace(
        /\[\[(?:Archivo|File|Imagen|Categoría|Category|Portal|Wikipedia):[^\]]*\]\]/gi,
        " ",
      )
      .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
      .replace(/\[\[([^\]]+)\]\]/g, "$1")
      .replace(/\[https?:\/\/[^\s\]]+\s+([^\]]+)\]/g, "$1")
      .replace(/\[https?:\/\/[^\]]*\]/g, " ")
      .replace(/'''''|'''|''/g, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/[ \t]+/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );
}

function extractLinks(value: string) {
  const links: string[] = [];
  const seen = new Set<string>();

  for (const match of value.matchAll(/\[\[([^\]|#]+)(?:\|[^\]]*)?\]\]/g)) {
    const title = match[1].trim();
    if (!title) continue;
    if (/^(?:Archivo|File|Imagen|Categoría|Category|Anexo|Wikipedia|Portal|Plantilla):/i.test(title)) {
      continue;
    }
    if (/^\d+(?:\s+de\s+\S+)?$/i.test(title)) continue;

    const key = title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    links.push(title);
  }

  return links;
}

function parseEntries(section: string): WikiEntry[] {
  const entries: WikiEntry[] = [];

  for (const line of section.split("\n")) {
    const trimmed = line.trimStart();
    if (!trimmed.startsWith("*")) continue;

    const raw = trimmed.replace(/^\*+\s*/, "");
    const match = raw.match(/^(?:\[\[)?(\d{1,4})(?:\]\])?\s*:\s*([\s\S]+)$/);
    if (!match) continue;

    const year = Number(match[1]);
    const rest = match[2];
    const text = stripWikiMarkup(rest);
    if (!Number.isFinite(year) || text.length < 18) continue;

    entries.push({
      year,
      text,
      links: extractLinks(rest),
    });
  }

  return entries;
}

function readSection(wikitext: string, heading: string) {
  const marker = `== ${heading} ==`;
  const start = wikitext.indexOf(marker);
  if (start < 0) return "";

  const after = wikitext.slice(start + marker.length);
  const next = after.search(/\n==\s*[^=]/);
  return next >= 0 ? after.slice(0, next) : after;
}

function todayParts(date: Date) {
  const dateKey = getDateKey(date);
  const [year, month, day] = dateKey.split("-").map(Number);
  const monthName = MONTHS[Math.max(0, Math.min(11, month - 1))];
  const label = `${day} de ${monthName}`;

  return { dateKey, year, month, day, monthName, label };
}

function wikiPageUrl(title: string) {
  return `https://es.wikipedia.org/wiki/${encodeURIComponent(
    title.replace(/\s+/g, "_"),
  )}`;
}

function datePageUrl(day: number, monthName: string) {
  return `https://es.wikipedia.org/wiki/${day}_de_${monthName}`;
}

async function fetchJson(url: string) {
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(WIKI_TIMEOUT_MS),
    headers: {
      Accept: "application/json",
      "User-Agent": WIKI_USER_AGENT,
    },
  });

  if (!response.ok) {
    throw new Error(`Wikimedia respondió ${response.status}.`);
  }

  return (await response.json()) as unknown;
}

async function fetchDateWikitext(day: number, monthName: string) {
  const url = new URL(WIKI_API);
  url.searchParams.set("action", "parse");
  url.searchParams.set("page", `${day}_de_${monthName}`);
  url.searchParams.set("prop", "wikitext");
  url.searchParams.set("format", "json");
  url.searchParams.set("formatversion", "2");

  const payload = (await fetchJson(url.toString())) as {
    parse?: { wikitext?: string };
  };

  const wikitext = payload?.parse?.wikitext ?? "";
  if (wikitext.length < 2_000) {
    throw new Error("Wikipedia no devolvió la página del día.");
  }

  return wikitext;
}

function eventScore(entry: WikiEntry) {
  const text = normalize(entry.text);
  let score = 0;

  if (ARGENTINA_HISTORY_PATTERN.test(text)) score += 10;
  if (/america latina|latinoamerica|chile|uruguay|brasil|paraguay|bolivia|peru|venezuela|mexico|colombia/.test(text)) {
    score += 3;
  }
  if (entry.year >= 1900) score += 2;
  if (entry.year >= 2000) score += 1;
  if (entry.text.length >= 90) score += 1;

  return score;
}

function pickEvents(entries: WikiEntry[], limit: number) {
  return [...entries]
    .sort(
      (a, b) =>
        eventScore(b) - eventScore(a) ||
        b.year - a.year ||
        b.text.length - a.text.length,
    )
    .slice(0, limit)
    .sort((a, b) => a.year - b.year);
}

function peopleScore(entry: WikiEntry) {
  const text = normalize(entry.text);
  let score = 0;
  if (ARGENTINA_HISTORY_PATTERN.test(text)) score += 8;
  if (/politic|presidente|escritor|poeta|cientific|medic|pintor|musico|compositor|ingenier|industrial|filosof|abogad|militar|deportista/.test(text)) {
    score += 3;
  }
  score += Math.min(3, Math.floor(entry.text.length / 60));
  return score;
}

function pickPeople(entries: WikiEntry[], limit: number) {
  return [...entries]
    .sort(
      (a, b) =>
        peopleScore(b) - peopleScore(a) ||
        b.year - a.year ||
        b.text.length - a.text.length,
    )
    .slice(0, limit)
    .sort((a, b) => a.year - b.year);
}

async function enrichPages(titles: string[]) {
  const unique = [...new Set(titles.map((title) => title.trim()).filter(Boolean))].slice(
    0,
    50,
  );
  const pages = new Map<string, WikiPage>();

  for (let index = 0; index < unique.length; index += 20) {
    const batch = unique.slice(index, index + 20);
    const url = new URL(WIKI_API);
    url.searchParams.set("action", "query");
    url.searchParams.set("format", "json");
    url.searchParams.set("formatversion", "2");
    url.searchParams.set("prop", "pageimages|extracts");
    url.searchParams.set("piprop", "thumbnail|original");
    url.searchParams.set("pithumbsize", "1200");
    url.searchParams.set("exintro", "1");
    url.searchParams.set("explaintext", "1");
    url.searchParams.set("titles", batch.join("|"));

    try {
      const payload = (await fetchJson(url.toString())) as WikiQueryResponse;
      const resultPages = payload?.query?.pages;

      if (Array.isArray(resultPages)) {
        for (const page of resultPages) {
          if (page?.title) pages.set(normalize(page.title), page);
        }
      }
    } catch (error) {
      console.warn(
        "[efemérides] No se pudieron enriquecer páginas de Wikipedia.",
        error instanceof Error ? error.message : error,
      );
    }

    if (index + 20 < unique.length) await delay(250);
  }

  return pages;
}

function pageForEntry(entry: WikiEntry, pages: Map<string, WikiPage>) {
  for (const link of entry.links) {
    const page = pages.get(normalize(link));
    if (page) return page;
  }

  return null;
}

function pageImageUrl(page: WikiPage | null) {
  if (!page) return "";

  const source = page.thumbnail?.source || page.original?.source || "";
  if (!source) return "";

  const clean = source
    .replace(/^https?:\/\/thumb\.wikimedia\.org\//i, "https://upload.wikimedia.org/")
    .split(/[?#]/)[0];

  if (!clean || /\.svg$/i.test(clean)) return "";
  return clean;
}

async function firstValidImage(
  entries: WikiEntry[],
  pages: Map<string, WikiPage>,
  options: { exclude?: string } = {},
) {
  let attempts = 0;

  for (const entry of entries) {
    const page = pageForEntry(entry, pages);
    const image = pageImageUrl(page);
    if (!image || !page) continue;
    if (options.exclude && image === options.exclude) continue;
    if (!isRealNewsImage(image)) continue;

    attempts += 1;
    if (attempts > 10) break;

    const referer = wikiPageUrl(page.title);
    const validation = await validateNewsImage(image, { referer });

    if (validation.ok) {
      return { image, referer, page };
    }
  }

  return null;
}

function trimExtract(value: string, maxSentences = 2) {
  const sentences = value.match(/[^.!?]+[.!?]+/g) ?? [value];
  return sentences.slice(0, maxSentences).join(" ").trim();
}

function entryParagraph(
  entry: WikiEntry,
  page: WikiPage | null,
  options: { detail?: boolean } = {},
) {
  const base = entry.text.endsWith(".") ? entry.text : `${entry.text}.`;

  // Los acontecimientos se cuentan con el texto del día. Los extractos de la
  // enciclopedia se reservan para las biografías, donde aportan contexto.
  if (options.detail === false) return `${entry.year} — ${base}`;

  const detail = page?.extract?.trim();
  if (!detail) return `${entry.year} — ${base}`;

  const cleanDetail = trimExtract(detail);
  if (!cleanDetail) return `${entry.year} — ${base}`;

  const withPeriod = cleanDetail.endsWith(".") ? cleanDetail : `${cleanDetail}.`;
  if (normalize(base).includes(normalize(withPeriod).slice(0, 60))) {
    return `${entry.year} — ${base}`;
  }

  return `${entry.year} — ${base} ${withPeriod}`;
}

function buildExcerpt(label: string) {
  return `Un repaso por los hechos, los nacimientos y las fallecimientos que marcaron el ${label}, con datos verificados y una mirada argentina sobre la historia.`;
}

async function buildEfemeridesNote(date: Date): Promise<DraftNote> {
  const { day, monthName, label } = todayParts(date);
  const wikitext = await fetchDateWikitext(day, monthName);
  const events = parseEntries(readSection(wikitext, "Acontecimientos"));
  const births = parseEntries(readSection(wikitext, "Nacimientos"));
  const deaths = parseEntries(readSection(wikitext, "Fallecimientos"));

  if (events.length < 6) {
    throw new Error("Wikipedia no devolvió suficientes acontecimientos del día.");
  }

  const selectedEvents = pickEvents(events, MAX_EVENTS);
  const selectedBirths = pickPeople(births, MAX_BIRTHS);
  const selectedDeaths = pickPeople(deaths, MAX_DEATHS);
  const pages = await enrichPages([
    ...selectedEvents.slice(0, 8).flatMap((entry) => entry.links.slice(0, 1)),
    ...selectedBirths.map((entry) => entry.links[0] ?? ""),
    ...selectedDeaths.map((entry) => entry.links[0] ?? ""),
  ]);

  // Para la foto principal preferimos un retrato de archivo antes que una
  // imagen de contexto de un acontecimiento.
  const mainImage = await firstValidImage(
    [...selectedBirths, ...selectedDeaths, ...selectedEvents],
    pages,
  );

  if (!mainImage) {
    throw new Error(REAL_IMAGE_REQUIRED_MESSAGE);
  }

  const bodyParts = [
    `Cada ${label} la historia vuelve sobre sus pasos. Esta selección reúne acontecimientos, nacimientos y fallecimientos que ayudan a entender el presente argentino y mundial, con datos verificados y sin adornos.`,
    "## 🏛️ Los hechos que marcaron la fecha",
    ...selectedEvents.map((entry) =>
      entryParagraph(entry, pageForEntry(entry, pages), { detail: false }),
    ),
    "## 🎂 Nacimientos",
    ...selectedBirths.map((entry) =>
      entryParagraph(entry, pageForEntry(entry, pages)),
    ),
    "## 🕯️ Fallecimientos",
    ...selectedDeaths.map((entry) =>
      entryParagraph(entry, pageForEntry(entry, pages)),
    ),
  ];

  const sources: NewsSource[] = [
    {
      title: `Wikipedia: ${label}`,
      url: datePageUrl(day, monthName),
    },
    ...selectedBirths
      .slice(0, 2)
      .map((entry) => pageForEntry(entry, pages))
      .filter((page): page is WikiPage => Boolean(page))
      .map((page) => ({
        title: `Wikipedia: ${page.title}`,
        url: wikiPageUrl(page.title),
      })),
  ];

  return {
    title: `Efemérides del ${label}: ${selectedEvents.length} hechos que marcaron la historia`,
    volanta: "Un día como hoy",
    excerpt: buildExcerpt(label),
    body: bodyParts.join("\n\n"),
    image: mainImage.image,
    imageReferer: mainImage.referer,
    sources,
  };
}

async function buildArchiveNote(
  date: Date,
  options: { excludeImage?: string } = {},
): Promise<DraftNote> {
  const { day, monthName, label } = todayParts(date);
  const wikitext = await fetchDateWikitext(day, monthName);
  const births = parseEntries(readSection(wikitext, "Nacimientos"));
  const deaths = parseEntries(readSection(wikitext, "Fallecimientos"));

  if (births.length + deaths.length < 8) {
    throw new Error("Wikipedia no devolvió suficientes nacimientos y fallecimientos.");
  }

  const selectedBirths = pickPeople(births, MAX_BIRTHS);
  const selectedDeaths = pickPeople(deaths, MAX_DEATHS);
  const pages = await enrichPages([
    ...selectedBirths.map((entry) => entry.links[0] ?? ""),
    ...selectedDeaths.map((entry) => entry.links[0] ?? ""),
  ]);

  const mainImage = await firstValidImage(
    [...selectedBirths, ...selectedDeaths],
    pages,
    { exclude: options.excludeImage },
  );

  if (!mainImage) {
    throw new Error(REAL_IMAGE_REQUIRED_MESSAGE);
  }

  const bodyParts = [
    `La misma fecha reúne nombres propios de la política, la ciencia, el arte y la industria. Este archivo recorre las vidas de quienes nacieron y murieron un ${label}, con datos de la enciclopedia libre y una selección pensada para el lector argentino.`,
    "## 🎂 Nacieron un " + label,
    ...selectedBirths.map((entry) =>
      entryParagraph(entry, pageForEntry(entry, pages)),
    ),
    "## 🕯️ Fallecieron un " + label,
    ...selectedDeaths.map((entry) =>
      entryParagraph(entry, pageForEntry(entry, pages)),
    ),
  ];

  const sources: NewsSource[] = [
    {
      title: `Wikipedia: ${label}`,
      url: datePageUrl(day, monthName),
    },
    ...[...selectedBirths, ...selectedDeaths]
      .slice(0, 3)
      .map((entry) => pageForEntry(entry, pages))
      .filter((page): page is WikiPage => Boolean(page))
      .map((page) => ({
        title: `Wikipedia: ${page.title}`,
        url: wikiPageUrl(page.title),
      })),
  ];

  return {
    title: `Nacimientos y fallecimientos del ${label}: las figuras que marcaron la fecha`,
    volanta: "Archivo CELIAD",
    excerpt: `Un recorrido por las vidas de quienes nacieron y murieron un ${label}, con sus aportes a la política, la ciencia, la cultura y la industria.`,
    body: bodyParts.join("\n\n"),
    image: mainImage.image,
    imageReferer: mainImage.referer,
    sources,
  };
}

async function publishNote(
  note: DraftNote,
  existing: NewsArticle[],
  dateKey: string,
): Promise<EfemeridesItemReport> {
  // Las dos notas de archivo comparten la página del día como fuente. Por eso
  // la idempotencia se controla por título y fecha, no por URL de referencia.
  const normalizedTitle = normalize(note.title);
  const duplicate = existing.some(
    (article) =>
      getDateKey(article.publishedAt) === dateKey &&
      normalize(article.title) === normalizedTitle,
  );

  if (duplicate) {
    return {
      status: "skipped",
      title: note.title,
      reason: "La nota de archivo de hoy ya está publicada.",
    };
  }

  const imageCheck = await validateNewsImage(note.image, {
    referer: note.imageReferer,
  });

  if (!imageCheck.ok) {
    return {
      status: "skipped",
      title: note.title,
      reason: imageCheck.reason || REAL_IMAGE_REQUIRED_MESSAGE,
    };
  }

  const impact = analyzeImpact({
    title: note.title,
    excerpt: note.excerpt,
    body: note.body,
    image: note.image,
    category: EFEMERIDES_CATEGORY,
    breaking: false,
    sources: note.sources,
    publishedAt: new Date().toISOString(),
  });

  if (!meetsAutoPublishThreshold(impact.score)) {
    return {
      status: "skipped",
      title: note.title,
      score: impact.score,
      reason: `Impacto ${impact.score}/100: no supera el umbral de 90.`,
    };
  }

  const created = await createNews({
    title: note.title,
    volanta: note.volanta,
    excerpt: note.excerpt,
    category: EFEMERIDES_CATEGORY,
    image: note.image,
    publishedAt: new Date().toISOString(),
    body: note.body,
    sources: note.sources,
    author: "Redacción CELIAD",
    featured: false,
    sectionFeatured: false,
    breaking: false,
    opinion: false,
    showOnHome: true,
    showInSection: true,
  });

  return {
    status: "created",
    title: created.title,
    slug: created.slug,
    score: impact.score,
  };
}

export async function publishDailyEfemerides(options: {
  existing?: NewsArticle[];
  date?: Date;
} = {}): Promise<EfemeridesReport> {
  const date = options.date ?? new Date();
  const { dateKey } = todayParts(date);
  const existing = options.existing ?? (await getNews());
  const items: EfemeridesItemReport[] = [];
  const todaySpecial = existing.filter(
    (article) =>
      article.category === EFEMERIDES_CATEGORY &&
      !article.opinion &&
      (article.showOnHome || article.showInSection) &&
      getDateKey(article.publishedAt) === dateKey,
  );

  const existingEfemerides = todaySpecial.find((article) =>
    /efem[eé]rides/i.test(article.title),
  );
  const hasEfemerides = Boolean(existingEfemerides);
  const hasArchive = todaySpecial.some((article) =>
    /nacimientos y fallecimientos/i.test(article.title),
  );
  let usedImage = existingEfemerides?.image ?? "";

  if (!hasEfemerides) {
    try {
      const note = await buildEfemeridesNote(date);
      usedImage = note.image;
      items.push(await publishNote(note, existing, dateKey));
    } catch (error) {
      items.push({
        status: "error",
        title: "Efemérides del día",
        reason:
          error instanceof Error
            ? error.message
            : "No se pudieron generar las efemérides.",
      });
    }
  } else {
    items.push({
      status: "skipped",
      title: "Efemérides del día",
      reason: "Las efemérides de hoy ya están publicadas.",
    });
  }

  const createdCount = items.filter((item) => item.status === "created").length;
  const currentCount = todaySpecial.length + createdCount;

  if (currentCount < 2 && !hasArchive) {
    try {
      const note = await buildArchiveNote(date, { excludeImage: usedImage });
      items.push(await publishNote(note, existing, dateKey));
    } catch (error) {
      items.push({
        status: "error",
        title: "Archivo del día",
        reason:
          error instanceof Error
            ? error.message
            : "No se pudo generar la nota de archivo.",
      });
    }
  } else if (!hasArchive) {
    items.push({
      status: "skipped",
      title: "Archivo del día",
      reason: "La sección ya tiene dos notas publicadas hoy.",
    });
  }

  return {
    dateKey,
    created: items.filter((item) => item.status === "created").length,
    skipped: items.filter((item) => item.status === "skipped").length,
    failed: items.filter((item) => item.status === "error").length,
    items,
  };
}

/** Solo para pruebas y previsualización: no publica nada. */
export const efemeridesInternals = {
  parseEntries,
  readSection,
  stripWikiMarkup,
  pickEvents,
  buildExcerpt,
  capitalize,
  buildEfemeridesNote,
  buildArchiveNote,
};
