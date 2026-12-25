import { createHash, randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readDataFile, writeDataFile } from "./data-store";
import { buildInstagramArticleUrl } from "./instagram";
import { isRealNewsImage } from "./news-image";
import type { NewsArticle } from "./news-types";
import { isSocialQueueEnabled } from "./social-config";
import {
  getSupabaseServerClient,
  isSupabaseWriteEnabled,
} from "./supabase";

const QUEUE_FILE = "social-queue.json";
const TABLE = "social_queue";
const SUPABASE_RETRY_MS = 10 * 60 * 1000;
const QUEUE_COLUMNS = [
  "id",
  "article_id",
  "slug",
  "url",
  "title_hash",
  "title",
  "excerpt",
  "category",
  "image",
  "published_at",
  "importance_score",
  "featured",
  "breaking",
  "opinion",
  "x_status",
  "x_attempts",
  "x_next_attempt_at",
  "x_last_error",
  "x_published_at",
  "x_external_id",
  "ig_status",
  "ig_attempts",
  "ig_next_attempt_at",
  "ig_last_error",
  "ig_published_at",
  "ig_external_id",
  "ig_story_external_id",
  "created_at",
  "updated_at",
].join(",");

export const SOCIAL_STATUSES = [
  "pending",
  "published",
  "failed",
  "skipped",
] as const;

export type SocialStatus = (typeof SOCIAL_STATUSES)[number];
export type SocialChannel = "x" | "ig";
export type SocialQueueStorageMode = "supabase" | "local";

export type SocialChannelState = {
  status: SocialStatus;
  attempts: number;
  nextAttemptAt: string | null;
  lastError: string | null;
  publishedAt: string | null;
  externalId: string | null;
  /** Solo Instagram: ID de la historia publicada además del post. */
  secondaryExternalId: string | null;
};

export type SocialQueueItem = {
  id: string;
  articleId: string;
  slug: string;
  url: string;
  titleHash: string;
  title: string;
  excerpt: string;
  category: string;
  image: string;
  publishedAt: string;
  importanceScore: number;
  featured: boolean;
  breaking: boolean;
  opinion: boolean;
  x: SocialChannelState;
  ig: SocialChannelState;
  createdAt: string;
  updatedAt: string;
};

export type SocialArticleSnapshot = {
  articleId: string;
  slug: string;
  url: string;
  titleHash: string;
  title: string;
  excerpt: string;
  category: string;
  image: string;
  publishedAt: string;
  importanceScore: number;
  featured: boolean;
  breaking: boolean;
  opinion: boolean;
};

export type SocialQueueSyncResult = {
  action: "enqueued" | "updated" | "unchanged" | "duplicate" | "disabled";
  item?: SocialQueueItem;
};

export type SocialQueueStore = {
  items: SocialQueueItem[];
  mode: SocialQueueStorageMode;
};

export type SocialQueueRow = {
  id: string;
  article_id: string;
  slug: string;
  url: string;
  title_hash: string;
  title: string;
  excerpt: string | null;
  category: string | null;
  image: string | null;
  published_at: string | null;
  importance_score: number | null;
  featured: boolean | null;
  breaking: boolean | null;
  opinion: boolean | null;
  x_status: string | null;
  x_attempts: number | null;
  x_next_attempt_at: string | null;
  x_last_error: string | null;
  x_published_at: string | null;
  x_external_id: string | null;
  ig_status: string | null;
  ig_attempts: number | null;
  ig_next_attempt_at: string | null;
  ig_last_error: string | null;
  ig_published_at: string | null;
  ig_external_id: string | null;
  ig_story_external_id: string | null;
  created_at: string | null;
  updated_at: string | null;
};

type QueueFile = {
  version: 1;
  items: SocialQueueItem[];
};

let localWriteQueue: Promise<void> = Promise.resolve();
let supabaseQueueBlockedUntil = 0;
let lastQueueWarningAt = 0;

export function normalizeSocialTitle(title: string) {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function socialTitleHash(title: string) {
  return createHash("sha256")
    .update(normalizeSocialTitle(title))
    .digest("hex");
}

export function isSocialStatus(value: unknown): value is SocialStatus {
  return (
    typeof value === "string" &&
    (SOCIAL_STATUSES as readonly string[]).includes(value)
  );
}

export function isChannelClaimable(
  state: SocialChannelState,
  nowMs: number,
  maxAttempts: number,
) {
  if (state.attempts >= maxAttempts) return false;

  const nextMs = state.nextAttemptAt
    ? new Date(state.nextAttemptAt).getTime()
    : NaN;

  if (state.status === "pending") {
    return !Number.isFinite(nextMs) || nextMs <= nowMs;
  }

  if (state.status === "failed") {
    return Number.isFinite(nextMs) && nextMs <= nowMs;
  }

  return false;
}

function validIso(value: unknown, fallback: string | null = null) {
  if (typeof value !== "string" || !value.trim()) return fallback;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : fallback;
}

function emptyChannelState(status: SocialStatus): SocialChannelState {
  return {
    status,
    attempts: 0,
    nextAttemptAt: null,
    lastError: status === "skipped" ? "not_public" : null,
    publishedAt: null,
    externalId: null,
    secondaryExternalId: null,
  };
}

function articleIsPublic(article: NewsArticle) {
  return (
    (article.showOnHome || article.showInSection) &&
    isRealNewsImage(article.image)
  );
}

function buildSnapshot(article: NewsArticle): SocialArticleSnapshot {
  const title = article.title.trim() || "Sin título";

  return {
    articleId: article.id,
    slug: article.slug,
    url: buildInstagramArticleUrl(article),
    titleHash: socialTitleHash(title),
    title,
    excerpt: article.excerpt?.trim() || "",
    category: article.category?.trim() || "",
    image: article.image?.trim() || "",
    publishedAt: validIso(article.publishedAt) ?? new Date().toISOString(),
    importanceScore: Number.isFinite(article.importanceScore)
      ? article.importanceScore
      : 0,
    featured: Boolean(article.featured) && !article.opinion,
    breaking: Boolean(article.breaking) && !article.opinion,
    opinion: Boolean(article.opinion),
  };
}

function mergeChannelVisibility(
  state: SocialChannelState,
  isPublic: boolean,
): SocialChannelState {
  if (!isPublic) {
    if (state.status === "pending" || state.status === "failed") {
      return {
        ...state,
        status: "skipped",
        nextAttemptAt: null,
        lastError: "not_public",
      };
    }

    return state;
  }

  if (state.status === "skipped" && state.lastError === "not_public") {
    return {
      ...state,
      status: "pending",
      attempts: 0,
      nextAttemptAt: null,
      lastError: null,
    };
  }

  return state;
}

function createQueueItem(
  snapshot: SocialArticleSnapshot,
  isPublic: boolean,
  nowIso: string,
): SocialQueueItem {
  const initialStatus: SocialStatus = isPublic ? "pending" : "skipped";

  return {
    id: randomUUID(),
    ...snapshot,
    x: emptyChannelState(initialStatus),
    ig: emptyChannelState(initialStatus),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function mergeQueueItem(
  existing: SocialQueueItem,
  snapshot: SocialArticleSnapshot,
  isPublic: boolean,
  nowIso: string,
): { item: SocialQueueItem; changed: boolean } {
  const next: SocialQueueItem = {
    ...existing,
    ...snapshot,
    x: mergeChannelVisibility(existing.x, isPublic),
    ig: mergeChannelVisibility(existing.ig, isPublic),
    updatedAt: nowIso,
  };

  const comparable = (item: SocialQueueItem) =>
    JSON.stringify({
      articleId: item.articleId,
      slug: item.slug,
      url: item.url,
      titleHash: item.titleHash,
      title: item.title,
      excerpt: item.excerpt,
      category: item.category,
      image: item.image,
      publishedAt: item.publishedAt,
      importanceScore: item.importanceScore,
      featured: item.featured,
      breaking: item.breaking,
      opinion: item.opinion,
      x: item.x,
      ig: item.ig,
    });

  const changed = comparable(existing) !== comparable(next);

  return {
    item: changed ? next : existing,
    changed,
  };
}

function normalizeChannelState(value: unknown): SocialChannelState {
  const candidate =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const status = isSocialStatus(candidate.status)
    ? candidate.status
    : "pending";
  const attempts =
    typeof candidate.attempts === "number" &&
    Number.isFinite(candidate.attempts) &&
    candidate.attempts >= 0
      ? Math.floor(candidate.attempts)
      : 0;

  return {
    status,
    attempts,
    nextAttemptAt: validIso(candidate.nextAttemptAt),
    lastError:
      typeof candidate.lastError === "string" && candidate.lastError.trim()
        ? candidate.lastError.trim()
        : null,
    publishedAt: validIso(candidate.publishedAt),
    externalId:
      typeof candidate.externalId === "string" && candidate.externalId.trim()
        ? candidate.externalId.trim()
        : null,
    secondaryExternalId:
      typeof candidate.secondaryExternalId === "string" &&
      candidate.secondaryExternalId.trim()
        ? candidate.secondaryExternalId.trim()
        : null,
  };
}

function normalizeLocalItem(value: unknown): SocialQueueItem | null {
  if (!value || typeof value !== "object") return null;

  const candidate = value as Record<string, unknown>;
  const id =
    typeof candidate.id === "string" && candidate.id.trim()
      ? candidate.id.trim()
      : null;
  const articleId =
    typeof candidate.articleId === "string" && candidate.articleId.trim()
      ? candidate.articleId.trim()
      : null;
  const slug =
    typeof candidate.slug === "string" && candidate.slug.trim()
      ? candidate.slug.trim()
      : null;
  const url =
    typeof candidate.url === "string" && candidate.url.trim()
      ? candidate.url.trim()
      : null;
  const titleHash =
    typeof candidate.titleHash === "string" && candidate.titleHash.trim()
      ? candidate.titleHash.trim()
      : null;
  const title =
    typeof candidate.title === "string" ? candidate.title.trim() : "";

  if (!id || !articleId || !slug || !url || !titleHash || !title) {
    return null;
  }

  const createdAt =
    validIso(candidate.createdAt) ?? new Date(0).toISOString();

  return {
    id,
    articleId,
    slug,
    url,
    titleHash,
    title,
    excerpt:
      typeof candidate.excerpt === "string" ? candidate.excerpt.trim() : "",
    category:
      typeof candidate.category === "string" ? candidate.category.trim() : "",
    image: typeof candidate.image === "string" ? candidate.image.trim() : "",
    publishedAt:
      validIso(candidate.publishedAt) ?? new Date(0).toISOString(),
    importanceScore:
      typeof candidate.importanceScore === "number" &&
      Number.isFinite(candidate.importanceScore)
        ? candidate.importanceScore
        : 0,
    featured: Boolean(candidate.featured),
    breaking: Boolean(candidate.breaking),
    opinion: Boolean(candidate.opinion),
    x: normalizeChannelState(candidate.x),
    ig: normalizeChannelState(candidate.ig),
    createdAt,
    updatedAt: validIso(candidate.updatedAt) ?? createdAt,
  };
}

function rowChannelState(
  row: SocialQueueRow,
  channel: SocialChannel,
): SocialChannelState {
  const prefix = channel;

  return normalizeChannelState({
    status: row[`${prefix}_status` as keyof SocialQueueRow],
    attempts: row[`${prefix}_attempts` as keyof SocialQueueRow],
    nextAttemptAt: row[`${prefix}_next_attempt_at` as keyof SocialQueueRow],
    lastError: row[`${prefix}_last_error` as keyof SocialQueueRow],
    publishedAt: row[`${prefix}_published_at` as keyof SocialQueueRow],
    externalId: row[`${prefix}_external_id` as keyof SocialQueueRow],
    secondaryExternalId:
      channel === "ig" ? row.ig_story_external_id : null,
  });
}

function toQueueRow(value: unknown) {
  return value as SocialQueueRow;
}

function rowToItem(row: SocialQueueRow): SocialQueueItem {
  const createdAt = validIso(row.created_at) ?? new Date(0).toISOString();

  return {
    id: String(row.id),
    articleId: String(row.article_id),
    slug: row.slug,
    url: row.url,
    titleHash: row.title_hash,
    title: row.title,
    excerpt: row.excerpt?.trim() ?? "",
    category: row.category?.trim() ?? "",
    image: row.image?.trim() ?? "",
    publishedAt: validIso(row.published_at) ?? createdAt,
    importanceScore:
      typeof row.importance_score === "number" &&
      Number.isFinite(row.importance_score)
        ? row.importance_score
        : 0,
    featured: Boolean(row.featured),
    breaking: Boolean(row.breaking),
    opinion: Boolean(row.opinion),
    x: rowChannelState(row, "x"),
    ig: rowChannelState(row, "ig"),
    createdAt,
    updatedAt: validIso(row.updated_at) ?? createdAt,
  };
}

function itemToInsertRow(item: SocialQueueItem) {
  return {
    id: item.id,
    article_id: item.articleId,
    slug: item.slug,
    url: item.url,
    title_hash: item.titleHash,
    title: item.title,
    excerpt: item.excerpt,
    category: item.category,
    image: item.image,
    published_at: item.publishedAt,
    importance_score: item.importanceScore,
    featured: item.featured,
    breaking: item.breaking,
    opinion: item.opinion,
    x_status: item.x.status,
    x_attempts: item.x.attempts,
    x_next_attempt_at: item.x.nextAttemptAt,
    x_last_error: item.x.lastError,
    x_published_at: item.x.publishedAt,
    x_external_id: item.x.externalId,
    ig_status: item.ig.status,
    ig_attempts: item.ig.attempts,
    ig_next_attempt_at: item.ig.nextAttemptAt,
    ig_last_error: item.ig.lastError,
    ig_published_at: item.ig.publishedAt,
    ig_external_id: item.ig.externalId,
    ig_story_external_id: item.ig.secondaryExternalId,
    created_at: item.createdAt,
    updated_at: item.updatedAt,
  };
}

function itemToUpdateRow(item: SocialQueueItem) {
  const row: Partial<ReturnType<typeof itemToInsertRow>> = itemToInsertRow(item);
  delete row.id;
  delete row.created_at;
  return row;
}

function channelStateColumns(
  channel: SocialChannel,
  state: SocialChannelState,
) {
  return {
    [`${channel}_status`]: state.status,
    [`${channel}_attempts`]: state.attempts,
    [`${channel}_next_attempt_at`]: state.nextAttemptAt,
    [`${channel}_last_error`]: state.lastError,
    [`${channel}_published_at`]: state.publishedAt,
    [`${channel}_external_id`]: state.externalId,
    ...(channel === "ig"
      ? { ig_story_external_id: state.secondaryExternalId }
      : {}),
  };
}

function isMissingQueueTable(error: {
  code?: string | null;
  message?: string | null;
}) {
  return Boolean(
    error.code === "42P01" ||
      error.code === "PGRST205" ||
      /could not find the table|relation .* does not exist|no existe la relaci/i.test(
        error.message ?? "",
      ),
  );
}

function handleQueueSupabaseError(error: unknown, context: string) {
  const record =
    error && typeof error === "object"
      ? (error as { code?: unknown; message?: unknown })
      : {};
  const code = typeof record.code === "string" ? record.code : "";
  const message =
    error instanceof Error
      ? error.message
      : typeof record.message === "string"
        ? record.message
        : String(error ?? "Error desconocido");

  if (isMissingQueueTable({ code, message })) {
    supabaseQueueBlockedUntil = Date.now() + SUPABASE_RETRY_MS;
    if (Date.now() >= lastQueueWarningAt) {
      lastQueueWarningAt = Date.now() + SUPABASE_RETRY_MS;
      console.warn(
        "[redes] La tabla social_queue no está disponible; se usa el respaldo local (data/social-queue.json). Ejecutá supabase/setup.sql.",
        message,
      );
    }
    return;
  }

  console.warn(`[redes] ${context}`, message);
}

async function trySupabaseQueue<T>(
  context: string,
  operation: (client: SupabaseClient) => Promise<T>,
): Promise<{ ok: true; value: T } | { ok: false }> {
  if (!isSupabaseWriteEnabled() || Date.now() < supabaseQueueBlockedUntil) {
    return { ok: false };
  }

  const client = getSupabaseServerClient();
  if (!client) return { ok: false };

  try {
    return { ok: true, value: await operation(client) };
  } catch (error) {
    handleQueueSupabaseError(error, context);
    return { ok: false };
  }
}

async function readLocalQueue() {
  try {
    const raw = await readDataFile(QUEUE_FILE);
    if (raw === null) return [];

    const parsed: unknown = JSON.parse(raw);
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === "object" && Array.isArray((parsed as QueueFile).items)
        ? (parsed as QueueFile).items
        : [];

    return list
      .map((item) => normalizeLocalItem(item))
      .filter((item): item is SocialQueueItem => item !== null);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    console.warn(
      "[redes] No se pudo leer la cola local.",
      error instanceof Error ? error.message : error,
    );
    return [];
  }
}

async function writeLocalQueue(items: SocialQueueItem[]) {
  const payload: QueueFile = { version: 1, items };
  await writeDataFile(QUEUE_FILE, `${JSON.stringify(payload, null, 2)}\n`);
}

async function mutateLocalQueue<T>(
  callback: (items: SocialQueueItem[]) => T | Promise<T>,
): Promise<T> {
  const run = async () => {
    const items = await readLocalQueue();
    const result = await callback(items);
    await writeLocalQueue(items);
    return result;
  };

  const queued = localWriteQueue.then(run, run);
  localWriteQueue = queued.then(
    () => undefined,
    () => undefined,
  );
  return queued;
}

async function fetchRemoteByColumn(
  client: SupabaseClient,
  column: "article_id" | "slug" | "url" | "title_hash",
  value: string,
) {
  const { data, error } = await client
    .from(TABLE)
    .select(QUEUE_COLUMNS)
    .eq(column, value)
    .maybeSingle();

  if (error) throw error;
  return data ? rowToItem(toQueueRow(data)) : null;
}

async function findRemoteMatch(
  client: SupabaseClient,
  snapshot: SocialArticleSnapshot,
) {
  for (const [column, value] of [
    ["article_id", snapshot.articleId],
    ["slug", snapshot.slug],
    ["url", snapshot.url],
  ] as const) {
    const match = await fetchRemoteByColumn(client, column, value);
    if (match) return { item: match, identity: true as const };
  }

  const byTitle = await fetchRemoteByColumn(
    client,
    "title_hash",
    snapshot.titleHash,
  );
  if (byTitle) return { item: byTitle, identity: false as const };

  return null;
}

function findByTitleHash(items: SocialQueueItem[], titleHash: string) {
  return items.find((item) => item.titleHash === titleHash) ?? null;
}

function findByIdentity(items: SocialQueueItem[], snapshot: SocialArticleSnapshot) {
  return (
    items.find(
      (item) =>
        item.articleId === snapshot.articleId ||
        item.slug === snapshot.slug ||
        item.url === snapshot.url,
    ) ?? null
  );
}

function isUniqueViolation(error: unknown) {
  if (!error || typeof error !== "object") return false;
  return (error as { code?: unknown }).code === "23505";
}

/**
 * Registra (o actualiza) la nota en la cola. Antes de insertar evita
 * duplicados por article id, slug, URL o hash normalizado del título. Las
 * notas ocultas quedan como `skipped` con motivo `not_public` hasta que se
 * publiquen; las ya publicadas en una red conservan ese estado.
 */
export async function syncSocialQueueForArticle(
  article: NewsArticle,
): Promise<SocialQueueSyncResult> {
  if (!isSocialQueueEnabled()) return { action: "disabled" };

  const snapshot = buildSnapshot(article);
  const isPublic = articleIsPublic(article);
  const nowIso = new Date().toISOString();

  const remote = await trySupabaseQueue(
    "No se pudo actualizar la cola en Supabase.",
    async (client): Promise<SocialQueueSyncResult> => {
      const match = await findRemoteMatch(client, snapshot);

      if (match && !match.identity) {
        return { action: "duplicate", item: match.item };
      }

      if (match) {
        const merged = mergeQueueItem(match.item, snapshot, isPublic, nowIso);
        if (!merged.changed) {
          return { action: "unchanged", item: merged.item };
        }

        const { data, error } = await client
          .from(TABLE)
          .update(itemToUpdateRow(merged.item))
          .eq("id", match.item.id)
          .select(QUEUE_COLUMNS)
          .maybeSingle();

        if (error) {
          if (isUniqueViolation(error)) {
            return { action: "duplicate", item: match.item };
          }
          throw error;
        }

        return {
          action: "updated",
          item: data ? rowToItem(toQueueRow(data)) : merged.item,
        };
      }

      const item = createQueueItem(snapshot, isPublic, nowIso);
      const { data, error } = await client
        .from(TABLE)
        .insert(itemToInsertRow(item))
        .select(QUEUE_COLUMNS)
        .single();

      if (error) {
        if (isUniqueViolation(error)) {
          const raced = await findRemoteMatch(client, snapshot);
          if (raced) {
            return { action: "duplicate", item: raced.item };
          }
        }
        throw error;
      }

      return { action: "enqueued", item: rowToItem(toQueueRow(data)) };
    },
  );

  if (remote.ok) return remote.value;

  return mutateLocalQueue((items) => {
    const identity = findByIdentity(items, snapshot);
    if (identity) {
      const merged = mergeQueueItem(identity, snapshot, isPublic, nowIso);
      if (!merged.changed) {
        return { action: "unchanged", item: merged.item };
      }

      const titleConflict = items.find(
        (item) =>
          item.id !== identity.id && item.titleHash === snapshot.titleHash,
      );
      if (titleConflict) {
        return { action: "duplicate", item: titleConflict };
      }

      const index = items.findIndex((item) => item.id === identity.id);
      items[index] = merged.item;
      return { action: "updated", item: merged.item };
    }

    const byTitle = findByTitleHash(items, snapshot.titleHash);
    if (byTitle) {
      return { action: "duplicate", item: byTitle };
    }

    const item = createQueueItem(snapshot, isPublic, nowIso);
    items.push(item);
    return { action: "enqueued", item };
  });
}

export async function readSocialQueueStore(): Promise<SocialQueueStore> {
  const remote = await trySupabaseQueue(
    "No se pudo leer la cola desde Supabase.",
    async (client): Promise<SocialQueueItem[]> => {
      const { data, error } = await client
        .from(TABLE)
        .select(QUEUE_COLUMNS)
        .order("created_at", { ascending: true })
        .limit(1000);

      if (error) throw error;
      return (data ?? []).map((row) => rowToItem(toQueueRow(row)));
    },
  );

  if (remote.ok) {
    return { items: remote.value, mode: "supabase" };
  }

  return { items: await readLocalQueue(), mode: "local" };
}

export async function listSocialQueueItems() {
  return (await readSocialQueueStore()).items;
}

function claimLocalItem(
  items: SocialQueueItem[],
  id: string,
  channel: SocialChannel,
  nowMs: number,
  leaseMs: number,
  maxAttempts: number,
) {
  const item = items.find((entry) => entry.id === id);
  if (!item) return null;

  const state = item[channel];
  if (!isChannelClaimable(state, nowMs, maxAttempts)) return null;

  const claimed: SocialChannelState = {
    ...state,
    attempts: state.attempts + 1,
    nextAttemptAt: new Date(nowMs + leaseMs).toISOString(),
  };
  const nextItem: SocialQueueItem = {
    ...item,
    [channel]: claimed,
    updatedAt: new Date(nowMs).toISOString(),
  };
  const index = items.findIndex((entry) => entry.id === id);
  items[index] = nextItem;
  return nextItem;
}

/**
 * Toma un ítem para publicar en una red. Incrementa el contador de intentos y
 * deja un lease en `nextAttemptAt` para que dos ejecuciones simultáneas no
 * publiquen la misma nota dos veces. Si el proceso cae, el lease vence y se
 * puede reintentar.
 */
export async function claimSocialQueueItem({
  id,
  channel,
  nowMs,
  leaseMs,
  maxAttempts,
}: {
  id: string;
  channel: SocialChannel;
  nowMs: number;
  leaseMs: number;
  maxAttempts: number;
}): Promise<SocialQueueItem | null> {
  const remote = await trySupabaseQueue(
    "No se pudo tomar un ítem de la cola en Supabase.",
    async (client): Promise<SocialQueueItem | null> => {
      const { data, error } = await client
        .from(TABLE)
        .select(QUEUE_COLUMNS)
        .eq("id", id)
        .maybeSingle();

      if (error) throw error;
      if (!data) return null;

      const item = rowToItem(toQueueRow(data));
      const state = item[channel];
      if (!isChannelClaimable(state, nowMs, maxAttempts)) return null;

      const claimed: SocialChannelState = {
        ...state,
        attempts: state.attempts + 1,
        nextAttemptAt: new Date(nowMs + leaseMs).toISOString(),
      };
      const nowIso = new Date(nowMs).toISOString();
      const { data: updated, error: updateError } = await client
        .from(TABLE)
        .update({
          ...channelStateColumns(channel, claimed),
          updated_at: nowIso,
        })
        .eq("id", id)
        .eq(`${channel}_status`, state.status)
        .eq(`${channel}_attempts`, state.attempts)
        .select(QUEUE_COLUMNS)
        .maybeSingle();

      if (updateError) throw updateError;
      return updated ? rowToItem(toQueueRow(updated)) : null;
    },
  );

  if (remote.ok) return remote.value;

  return mutateLocalQueue((items) =>
    claimLocalItem(items, id, channel, nowMs, leaseMs, maxAttempts),
  );
}

/**
 * Guarda el estado final de un intento (publicado, fallido o reintento
 * programado). Solo pisa el estado si el número de intentos coincide con el
 * que se reclamó, para no perder resultados de otro proceso.
 */
export async function saveSocialQueueChannelState({
  id,
  channel,
  state,
  expectedAttempts,
}: {
  id: string;
  channel: SocialChannel;
  state: SocialChannelState;
  expectedAttempts: number;
}): Promise<SocialQueueItem | null> {
  const remote = await trySupabaseQueue(
    "No se pudo guardar el estado de la cola en Supabase.",
    async (client): Promise<SocialQueueItem | null> => {
      const nowIso = new Date().toISOString();
      const { data, error } = await client
        .from(TABLE)
        .update({
          ...channelStateColumns(channel, state),
          updated_at: nowIso,
        })
        .eq("id", id)
        .eq(`${channel}_attempts`, expectedAttempts)
        .select(QUEUE_COLUMNS)
        .maybeSingle();

      if (error) throw error;
      return data ? rowToItem(toQueueRow(data)) : null;
    },
  );

  if (remote.ok) return remote.value;

  return mutateLocalQueue((items) => {
    const item = items.find((entry) => entry.id === id);
    if (!item) return null;
    if (item[channel].attempts !== expectedAttempts) return null;

    const nextItem: SocialQueueItem = {
      ...item,
      [channel]: normalizeChannelState(state),
      updatedAt: new Date().toISOString(),
    };
    const index = items.findIndex((entry) => entry.id === id);
    items[index] = nextItem;
    return nextItem;
  });
}

/**
 * Marca una red como omitida para un ítem (nota oculta o inexistente). No
 * toca ítems ya publicados.
 */
export async function skipSocialQueueChannel({
  id,
  channel,
  reason,
}: {
  id: string;
  channel: SocialChannel;
  reason: string;
}): Promise<SocialQueueItem | null> {
  const remote = await trySupabaseQueue(
    "No se pudo omitir un ítem de la cola en Supabase.",
    async (client): Promise<SocialQueueItem | null> => {
      const nowIso = new Date().toISOString();
      const { data, error } = await client
        .from(TABLE)
        .update({
          [`${channel}_status`]: "skipped",
          [`${channel}_next_attempt_at`]: null,
          [`${channel}_last_error`]: reason,
          updated_at: nowIso,
        })
        .eq("id", id)
        .in(`${channel}_status`, ["pending", "failed"])
        .select(QUEUE_COLUMNS)
        .maybeSingle();

      if (error) throw error;
      return data ? rowToItem(toQueueRow(data)) : null;
    },
  );

  if (remote.ok) return remote.value;

  return mutateLocalQueue((items) => {
    const item = items.find((entry) => entry.id === id);
    if (!item) return null;

    const state = item[channel];
    if (state.status !== "pending" && state.status !== "failed") {
      return null;
    }

    const nextItem: SocialQueueItem = {
      ...item,
      [channel]: {
        ...state,
        status: "skipped",
        nextAttemptAt: null,
        lastError: reason,
      },
      updatedAt: new Date().toISOString(),
    };
    const index = items.findIndex((entry) => entry.id === id);
    items[index] = nextItem;
    return nextItem;
  });
}

/**
 * Cuando una red no tiene credenciales, todas las notas pendientes o
 * fallidas de esa red quedan como `skipped` con motivo `config_missing`. La
 * otra red y los feeds/imágenes no se ven afectados.
 */
export async function skipAllSocialQueueChannel({
  channel,
  reason,
}: {
  channel: SocialChannel;
  reason: string;
}): Promise<number> {
  const remote = await trySupabaseQueue(
    "No se pudo omitir la cola en Supabase.",
    async (client): Promise<number> => {
      const nowIso = new Date().toISOString();
      const { data, error } = await client
        .from(TABLE)
        .update({
          [`${channel}_status`]: "skipped",
          [`${channel}_next_attempt_at`]: null,
          [`${channel}_last_error`]: reason,
          updated_at: nowIso,
        })
        .in(`${channel}_status`, ["pending", "failed"])
        .select("id");

      if (error) throw error;
      return data?.length ?? 0;
    },
  );

  if (remote.ok) return remote.value;

  return mutateLocalQueue((items) => {
    const nowIso = new Date().toISOString();
    let count = 0;

    for (const item of items) {
      const state = item[channel];
      if (state.status !== "pending" && state.status !== "failed") continue;

      item[channel] = {
        ...state,
        status: "skipped",
        nextAttemptAt: null,
        lastError: reason,
      };
      item.updatedAt = nowIso;
      count += 1;
    }

    return count;
  });
}

export type SocialRequeueTarget = "skipped" | "failed" | "both";

/**
 * Reencola manualmente ítems omitidos o fallidos para reintentarlos. En
 * Instagram se conserva el ID del post si ya se había publicado, para que el
 * reintento solo complete la historia.
 */
export async function requeueSocialQueue({
  channels,
  target,
}: {
  channels: SocialChannel[];
  target: SocialRequeueTarget;
}): Promise<number> {
  const statuses: SocialStatus[] =
    target === "both" ? ["skipped", "failed"] : [target];
  const selected = [...new Set(channels)];
  const nowIso = new Date().toISOString();

  const remote = await trySupabaseQueue(
    "No se pudo reencolar en Supabase.",
    async (client): Promise<number> => {
      let total = 0;

      for (const channel of selected) {
        const { data, error } = await client
          .from(TABLE)
          .update({
            [`${channel}_status`]: "pending",
            [`${channel}_attempts`]: 0,
            [`${channel}_next_attempt_at`]: null,
            [`${channel}_last_error`]: null,
            updated_at: nowIso,
          })
          .in(`${channel}_status`, statuses)
          .select("id");

        if (error) throw error;
        total += data?.length ?? 0;
      }

      return total;
    },
  );

  if (remote.ok) return remote.value;

  return mutateLocalQueue((items) => {
    let total = 0;

    for (const item of items) {
      for (const channel of selected) {
        const state = item[channel];
        if (!statuses.includes(state.status)) continue;

        item[channel] = {
          ...state,
          status: "pending",
          attempts: 0,
          nextAttemptAt: null,
          lastError: null,
        };
        item.updatedAt = nowIso;
        total += 1;
      }
    }

    return total;
  });
}
