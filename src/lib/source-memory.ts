import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { sanitizeSources, sourceHost, sourceTitleFromUrl } from "./news-sources";
import type { NewsSource } from "./news-types";
import {
  getSupabaseServerClient,
  isSupabaseWriteEnabled,
} from "./supabase";

const DATA_DIR = path.join(process.cwd(), "data");
const SOURCE_MEMORY_FILE = path.join(DATA_DIR, "fuentes-ia.json");
const MAX_TAGS = 10;
const SUPABASE_RETRY_MS = 10 * 60 * 1000;

export const SOURCE_MEMORY_FILE_LABEL = "data/fuentes-ia.json";

export type SavedSource = {
  id: string;
  url: string;
  title: string;
  category: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
};

type FuenteRow = {
  id: string | number;
  url: string | null;
  titulo: string | null;
  categoria: string | null;
  etiquetas: string[] | null;
  creado_en: string | null;
  actualizado_en: string | null;
};

let writeQueue: Promise<void> = Promise.resolve();
let supabaseBlockedUntil = 0;

const STOP_WORDS = new Set([
  "para",
  "porque",
  "sobre",
  "entre",
  "desde",
  "hasta",
  "cuando",
  "donde",
  "como",
  "este",
  "esta",
  "estos",
  "estas",
  "otro",
  "otra",
  "otros",
  "otras",
  "todo",
  "toda",
  "todos",
  "todas",
  "mismo",
  "misma",
  "cada",
  "tras",
  "ante",
  "bajo",
  "contra",
  "desde",
  "durante",
  "mediante",
  "segun",
  "solo",
  "sobre",
  "tambien",
  "puede",
  "pueden",
  "hace",
  "hacia",
  "habia",
  "habian",
  "sera",
  "seran",
  "fue",
  "fueron",
  "esta",
  "estan",
  "noticia",
  "noticias",
  "apuntes",
  "fuente",
  "fuentes",
  "redactar",
  "nota",
  "notas",
  "sobre",
  "desde",
  "hasta",
  "porque",
  "aunque",
  "mientras",
  "donde",
  "quien",
  "quienes",
  "que",
  "con",
  "por",
  "las",
  "los",
  "una",
  "uno",
  "unos",
  "unas",
  "del",
  "al",
  "se",
  "su",
  "sus",
  "lo",
  "la",
  "el",
  "en",
  "y",
  "o",
  "de",
  "a",
]);

function normalizeForMatch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function cleanTags(value: unknown) {
  if (!Array.isArray(value)) return [];

  const seen = new Set<string>();
  const tags: string[] = [];

  for (const item of value) {
    if (typeof item !== "string") continue;
    const tag = item
      .toLowerCase()
      .replace(/[^a-z0-9áéíóúüñ\s-]/gi, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60);
    const key = normalizeForMatch(tag);

    if (!tag || seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
    if (tags.length >= MAX_TAGS) break;
  }

  return tags;
}

export function extractTags(value: string, max = MAX_TAGS) {
  const tokens = normalizeForMatch(value)
    .replace(/[^a-z0-9áéíóúüñ\s-]/gi, " ")
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(
      (token) =>
        token.length >= 4 &&
        token.length <= 32 &&
        !STOP_WORDS.has(token) &&
        !/^\d+$/.test(token),
    );

  return [...new Set(tokens)].slice(0, max);
}

function mergeTags(current: string[], incoming: string[]) {
  const seen = new Set<string>();
  const merged: string[] = [];

  for (const tag of [...current, ...incoming]) {
    const key = normalizeForMatch(tag);
    if (!tag.trim() || seen.has(key)) continue;
    seen.add(key);
    merged.push(tag);
    if (merged.length >= MAX_TAGS) break;
  }

  return merged;
}

function normalizeSavedSource(value: unknown): SavedSource | null {
  if (!value || typeof value !== "object") return null;

  const candidate = value as Record<string, unknown>;
  const url = typeof candidate.url === "string" ? candidate.url.trim() : "";
  const sanitized = sanitizeSources([{ url, title: candidate.title ?? candidate.titulo }]);

  if (sanitized.length === 0) return null;

  const source = sanitized[0];
  const now = new Date().toISOString();
  const id =
    typeof candidate.id === "string" && candidate.id.trim()
      ? candidate.id
      : randomUUID();
  const category =
    typeof candidate.category === "string"
      ? candidate.category.trim()
      : typeof candidate.categoria === "string"
        ? candidate.categoria.trim()
        : "";
  const createdAt =
    typeof candidate.createdAt === "string"
      ? candidate.createdAt
      : typeof candidate.creado_en === "string"
        ? candidate.creado_en
        : now;
  const updatedAt =
    typeof candidate.updatedAt === "string"
      ? candidate.updatedAt
      : typeof candidate.actualizado_en === "string"
        ? candidate.actualizado_en
        : createdAt;

  return {
    id,
    url: source.url,
    title: source.title,
    category: category || "Sin categoría",
    tags: cleanTags(candidate.tags ?? candidate.etiquetas),
    createdAt,
    updatedAt,
  };
}

function rowToSavedSource(row: FuenteRow): SavedSource | null {
  return normalizeSavedSource({
    id: String(row.id),
    url: row.url,
    title: row.titulo,
    category: row.categoria,
    tags: row.etiquetas,
    createdAt: row.creado_en,
    updatedAt: row.actualizado_en,
  });
}

async function readLocalSources() {
  try {
    const raw = await fs.readFile(SOURCE_MEMORY_FILE, "utf8");
    const parsed: unknown = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : [];

    return list
      .map((item) => normalizeSavedSource(item))
      .filter((item): item is SavedSource => item !== null);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    console.warn(
      "[fuentes-ia] No se pudo leer la memoria local de fuentes.",
      error instanceof Error ? error.message : error,
    );
    return [];
  }
}

async function writeLocalSources(sources: SavedSource[]) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(
    SOURCE_MEMORY_FILE,
    `${JSON.stringify(sources, null, 2)}\n`,
    "utf8",
  );
}

function isMissingTable(error: { code?: string; message?: string }) {
  return Boolean(
    error.code === "42P01" ||
      error.code === "PGRST205" ||
      /could not find the table|relation .* does not exist|no existe la relaci/i.test(
        error.message ?? "",
      ),
  );
}

async function readSupabaseSources() {
  if (!isSupabaseWriteEnabled() || Date.now() < supabaseBlockedUntil) return [];

  const client = getSupabaseServerClient();
  if (!client) return [];

  const { data, error } = await client
    .from("fuentes_ia")
    .select("id,url,titulo,categoria,etiquetas,creado_en,actualizado_en")
    .order("actualizado_en", { ascending: false })
    .limit(500);

  if (error) {
    if (isMissingTable(error)) {
      supabaseBlockedUntil = Date.now() + SUPABASE_RETRY_MS;
      return [];
    }

    console.warn("[fuentes-ia] No se pudo leer Supabase.", error.message);
    return [];
  }

  return (data ?? [])
    .map((row) => rowToSavedSource(row as FuenteRow))
    .filter((item): item is SavedSource => item !== null);
}

async function writeSupabaseSources(sources: SavedSource[]) {
  if (!isSupabaseWriteEnabled() || Date.now() < supabaseBlockedUntil) return;
  if (sources.length === 0) return;

  const client = getSupabaseServerClient();
  if (!client) return;

  const rows = sources.map((source) => ({
    id: source.id,
    url: source.url,
    titulo: source.title,
    categoria: source.category,
    etiquetas: source.tags,
    creado_en: source.createdAt,
    actualizado_en: source.updatedAt,
  }));

  const { error } = await client
    .from("fuentes_ia")
    .upsert(rows, { onConflict: "url" });

  if (error) {
    if (isMissingTable(error)) {
      supabaseBlockedUntil = Date.now() + SUPABASE_RETRY_MS;
      return;
    }

    console.warn("[fuentes-ia] No se pudo guardar en Supabase.", error.message);
  }
}

async function mutateLocal<T>(callback: (sources: SavedSource[]) => T) {
  const run = async () => {
    const sources = await readLocalSources();
    const result = callback(sources);
    await writeLocalSources(sources);
    return result;
  };

  const result = writeQueue.then(run, run);
  writeQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

export async function listSavedSources() {
  const [local, remote] = await Promise.all([
    readLocalSources(),
    readSupabaseSources(),
  ]);
  const byUrl = new Map<string, SavedSource>();

  for (const source of local) byUrl.set(source.url, source);

  for (const source of remote) {
    const current = byUrl.get(source.url);
    if (!current) {
      byUrl.set(source.url, source);
      continue;
    }

    if (
      new Date(source.updatedAt).getTime() >=
      new Date(current.updatedAt).getTime()
    ) {
      byUrl.set(source.url, {
        ...current,
        ...source,
        tags: mergeTags(current.tags, source.tags),
        createdAt: current.createdAt,
      });
    }
  }

  return [...byUrl.values()].sort(
    (a, b) =>
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );
}

export async function rememberSources(
  sources: NewsSource[],
  meta: {
    category?: string;
    tags?: string[];
    preferIncomingTags?: boolean;
  } = {},
) {
  const cleanSources = sanitizeSources(sources);
  if (cleanSources.length === 0) return [];

  const now = new Date().toISOString();
  const category = meta.category?.trim() || "Sin categoría";
  const incomingTags = cleanTags(meta.tags ?? []);
  const saved: SavedSource[] = [];

  await mutateLocal((current) => {
    const byUrl = new Map(current.map((source) => [source.url, source]));

    for (const source of cleanSources) {
      const existing = byUrl.get(source.url);
      const record: SavedSource = {
        id: existing?.id ?? randomUUID(),
        url: source.url,
        title:
          source.title?.trim() ||
          existing?.title ||
          sourceTitleFromUrl(source.url) ||
          sourceHost(source.url),
        category: category || existing?.category || "Sin categoría",
        tags: meta.preferIncomingTags
          ? mergeTags(incomingTags, existing?.tags ?? [])
          : mergeTags(existing?.tags ?? [], incomingTags),
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };

      byUrl.set(record.url, record);
      saved.push(record);
    }

    current.splice(0, current.length, ...byUrl.values());
  });

  await writeSupabaseSources(saved);
  return saved;
}

export async function addSavedSource(input: {
  url: string;
  title?: string;
  category?: string;
  tags?: string[];
}) {
  const [source] = await rememberSources(
    [{ url: input.url, title: input.title ?? "" }],
    { category: input.category, tags: input.tags, preferIncomingTags: true },
  );

  return source ?? null;
}

export async function deleteSavedSource(id: string) {
  let removed = false;

  await mutateLocal((sources) => {
    const index = sources.findIndex((source) => source.id === id);
    if (index === -1) return;
    sources.splice(index, 1);
    removed = true;
  });

  if (isSupabaseWriteEnabled() && Date.now() >= supabaseBlockedUntil) {
    const client = getSupabaseServerClient();
    if (client) {
      const { error } = await client.from("fuentes_ia").delete().eq("id", id);
      if (error && !isMissingTable(error)) {
        console.warn(
          "[fuentes-ia] No se pudo eliminar en Supabase.",
          error.message,
        );
      }
    }
  }

  return removed;
}

/**
 * Busca fuentes guardadas que compartan categoría, etiquetas o palabras
 * clave con la consigna. Se adjuntan como contexto, nunca como datos nuevos.
 */
export async function findRelevantSources(input: {
  text: string;
  category?: string;
  limit?: number;
}) {
  const sources = await listSavedSources();
  const tokens = new Set(extractTags(input.text, 16));
  const category = normalizeForMatch(input.category?.trim() ?? "");
  const scored = sources
    .map((source) => {
      let score = 0;
      const sourceCategory = normalizeForMatch(source.category);
      const title = normalizeForMatch(source.title);
      const tags = source.tags.map((tag) => normalizeForMatch(tag));

      if (category && sourceCategory === category) score += 6;

      for (const token of tokens) {
        if (tags.some((tag) => tag.includes(token) || token.includes(tag))) {
          score += 3;
        }
        if (title.includes(token)) score += 1;
      }

      if (source.url && normalizeForMatch(input.text).includes(normalizeForMatch(source.title))) {
        score += 2;
      }

      return { source, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, input.limit ?? 5);

  return scored.map((item) => item.source);
}
