import { randomUUID } from "node:crypto";
import {
  getPlainTextFromBlocks,
  parseNewsBody,
  serializeNewsBody,
  slugify,
  type NewsBlock,
} from "./news-content";
import { sanitizeSources } from "./news-sources";
import { parseImportanceScore } from "./importance";
import { isRealNewsImage, REAL_IMAGE_REQUIRED_MESSAGE } from "./news-image";
import type { NewsArticle, NewsInput } from "./news-types";
import { readDataFile, writeDataFile } from "./data-store";
import {
  getSupabaseReadClient,
  getSupabaseServerClient,
  isSupabaseConfigured,
  isSupabaseWriteEnabled,
} from "./supabase";

const NEWS_COLUMNS =
  "id,titulo,bajada,categoria,imagen,cuerpo,destacada,ultimo_momento,creada_en";
const BREAKING_WINDOW_MS = 24 * 60 * 60 * 1000;
const PUBLIC_NEWS_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

let localWriteQueue: Promise<void> = Promise.resolve();
let supabaseReadBlockedUntil = 0;

type NoticiaRow = {
  id: string | number;
  titulo: string | null;
  bajada: string | null;
  categoria: string | null;
  imagen: string | null;
  cuerpo: string | null;
  destacada: boolean | null;
  ultimo_momento: boolean | null;
  creada_en: string | null;
};

function sortByDateDesc(news: NewsArticle[]) {
  return [...news].sort(
    (a, b) =>
      new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
  );
}

function uniqueSlug(base: string, used: Set<string>, id: string) {
  if (!used.has(base)) return base;

  const suffix = id.replace(/[^a-z0-9]/gi, "").slice(0, 6) || "2";
  let slug = `${base}-${suffix}`;
  let counter = 2;

  while (used.has(slug)) {
    slug = `${base}-${suffix}-${counter}`;
    counter += 1;
  }

  return slug;
}

function withUniqueSlugs(news: NewsArticle[]) {
  const used = new Set<string>();

  return news.map((article) => {
    const base = article.slug?.trim() || slugify(article.title);
    const slug = uniqueSlug(base, used, article.id);
    used.add(slug);
    return { ...article, slug };
  });
}

function rowToArticle(row: NoticiaRow): NewsArticle {
  const body = row.cuerpo ?? "";
  const parsed = parseNewsBody(body);
  const publishedAt = row.creada_en || new Date(0).toISOString();
  const id = String(row.id);

  return {
    id,
    slug:
      parsed.document.slug?.trim() ||
      slugify(row.titulo || "noticia"),
    title: row.titulo?.trim() || "Sin título",
    volanta: parsed.document.volanta?.trim() || "",
    excerpt: row.bajada?.trim() || "",
    category: row.categoria?.trim() || "Sociedad",
    image: row.imagen?.trim() || "",
    publishedAt,
    body,
    sources: sanitizeSources(parsed.document.sources),
    author: parsed.document.author?.trim() || "Redacción Celiad",
    featured: Boolean(row.destacada),
    sectionFeatured: Boolean(parsed.document.sectionFeatured),
    breaking: Boolean(row.ultimo_momento),
    opinion: Boolean(parsed.document.opinion),
    showOnHome: parsed.document.showOnHome !== false,
    showInSection: parsed.document.showInSection !== false,
    importanceScore: parseImportanceScore(parsed.document.importanceScore),
    createdAt: publishedAt,
    updatedAt: parsed.document.updatedAt || publishedAt,
  };
}

async function readLocalNews() {
  try {
    const raw = await readDataFile("news.json");
    if (raw === null) return [];

    const parsed: unknown = JSON.parse(raw);
    const news = Array.isArray(parsed) ? (parsed as NewsArticle[]) : [];

    return news.map((article) => {
      const parsed = parseNewsBody(
        typeof article.body === "string" ? article.body : "",
      );

      return {
        ...article,
        volanta: typeof article.volanta === "string" ? article.volanta : "",
        sources: sanitizeSources(article.sources),
        sectionFeatured: Boolean(article.sectionFeatured),
        opinion: Boolean(article.opinion),
        // Las notas creadas antes de existir estos campos se consideran visibles.
        showOnHome: article.showOnHome !== false,
        showInSection: article.showInSection !== false,
        importanceScore: parseImportanceScore(
          article.importanceScore ?? parsed.document.importanceScore,
        ),
      };
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }
    throw error;
  }
}

async function writeLocalNews(news: NewsArticle[]) {
  await writeDataFile("news.json", `${JSON.stringify(news, null, 2)}\n`);
}

async function mutateLocal<T>(callback: (news: NewsArticle[]) => T) {
  const run = async () => {
    const news = await readLocalNews();
    const result = callback(news);
    await writeLocalNews(news);
    return result;
  };

  const result = localWriteQueue.then(run, run);
  localWriteQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

function toSupabaseRow(
  input: NewsInput,
  options: {
    id?: string;
    slug: string;
    updatedAt: string;
  },
): Omit<NoticiaRow, "id"> & { id?: string } {
  const doc = parseNewsBody(input.body).document;
  const body = serializeNewsBody({
    v: 1,
    slug: options.slug,
    author: input.author,
    volanta: input.volanta?.trim() || "",
    sources: sanitizeSources(input.sources),
    opinion: input.opinion,
    showOnHome: input.showOnHome !== false,
    showInSection: input.showInSection !== false,
    sectionFeatured: input.opinion ? false : input.sectionFeatured,
    importanceScore: parseImportanceScore(input.importanceScore),
    updatedAt: options.updatedAt,
    blocks: doc.blocks,
  });

  return {
    ...(options.id ? { id: options.id } : {}),
    titulo: input.title,
    bajada: input.excerpt,
    categoria: input.category,
    imagen: input.image,
    cuerpo: body,
    destacada: input.opinion ? false : input.featured,
    ultimo_momento: input.opinion ? false : input.breaking,
    creada_en: input.publishedAt,
  };
}

function isMissingIdError(message: string | undefined) {
  return Boolean(
    message &&
      /null value in column ["']?id["']?|violates not-null constraint/i.test(
        message,
      ),
  );
}

async function insertNoticia(
  input: NewsInput,
  slug: string,
  updatedAt: string,
) {
  const client = getSupabaseServerClient();
  if (!client) {
    throw new Error(
      "Falta SUPABASE_SERVICE_ROLE_KEY para guardar noticias en Supabase.",
    );
  }

  const row = toSupabaseRow(input, { slug, updatedAt });

  // Primero dejamos que la base genere el id (identity o uuid). Si la tabla
  // tiene un id de texto sin default, reintentamos con un id generado.
  for (const attempt of [row, { ...row, id: randomUUID() }]) {
    const { data, error } = await client
      .from("noticias")
      .insert(attempt)
      .select(NEWS_COLUMNS)
      .single();

    if (!error && data) return rowToArticle(data as NoticiaRow);

    if (error && !isMissingIdError(error.message)) {
      throw new Error(`Supabase no pudo crear la noticia: ${error.message}`);
    }
  }

  throw new Error(
    "Supabase no pudo crear la noticia: la tabla noticias no aceptó el id generado.",
  );
}

async function unsetOtherFeatured(keepId: string) {
  const client = getSupabaseServerClient();
  if (!client) return;

  const { error } = await client
    .from("noticias")
    .update({ destacada: false })
    .neq("id", keepId)
    .eq("destacada", true);

  if (error) {
    console.warn("No se pudieron desmarcar otras notas principales", error);
  }
}

async function unsetOtherSectionFeatured(category: string, keepId: string) {
  const client = getSupabaseServerClient();
  if (!client) return;

  const { data, error } = await client
    .from("noticias")
    .select(NEWS_COLUMNS)
    .eq("categoria", category);

  if (error || !data) return;

  for (const raw of data as NoticiaRow[]) {
    if (String(raw.id) === keepId) continue;
    const parsed = parseNewsBody(raw.cuerpo ?? "");
    if (!parsed.document.sectionFeatured) continue;

    const body = serializeNewsBody({
      ...parsed.document,
      sectionFeatured: false,
    });

    await client.from("noticias").update({ cuerpo: body }).eq("id", raw.id);
  }
}

function unsetOtherFeaturedLocal(news: NewsArticle[], keepId?: string) {
  for (const article of news) {
    if (article.id !== keepId) article.featured = false;
  }
}

function unsetOtherSectionFeaturedLocal(
  news: NewsArticle[],
  category: string,
  keepId?: string,
) {
  for (const article of news) {
    if (article.id !== keepId && article.category === category) {
      article.sectionFeatured = false;
    }
  }
}

/**
 * Una nota es pública si está habilitada al menos en portada o en su sección y
 * además tiene una imagen real. Las que no cumplen solo se ven en /admin.
 */
export function isArticlePublic(article: NewsArticle) {
  return (
    (article.showOnHome || article.showInSection) &&
    isRealNewsImage(article.image)
  );
}

/** El último momento deja de mostrarse 24 horas después de publicarse. */
export function isBreakingActive(
  article: NewsArticle,
  now = Date.now(),
) {
  if (!article.breaking) return false;

  const publishedAt = new Date(article.publishedAt).getTime();
  if (!Number.isFinite(publishedAt)) return false;

  const age = now - publishedAt;
  return age >= 0 && age <= BREAKING_WINDOW_MS;
}

/**
 * Las notas dejan de listarse en portada, secciones y sitemap después de tres
 * días (72 horas). El registro no se borra: sigue disponible en /admin y en su
 * URL directa.
 */
export function isArticleRecent(article: NewsArticle, now = Date.now()) {
  const publishedAt = new Date(article.publishedAt).getTime();
  if (!Number.isFinite(publishedAt)) return false;

  return now - publishedAt <= PUBLIC_NEWS_WINDOW_MS;
}

async function readSupabaseNews() {
  const client = getSupabaseReadClient();
  if (!client) return null;
  if (Date.now() < supabaseReadBlockedUntil) return null;

  const { data, error } = await client
    .from("noticias")
    .select(NEWS_COLUMNS)
    .order("creada_en", { ascending: false });

  if (error) {
    // Si la clave pública todavía no tiene permisos, no repetimos el intento
    // en cada request ni llenamos la consola de errores.
    if (/permission denied|42501/i.test(error.message)) {
      supabaseReadBlockedUntil = Date.now() + 60_000;
    }

    throw new Error(error.message);
  }

  return (data ?? []).map((row) => rowToArticle(row as NoticiaRow));
}

export async function getNews() {
  if (isSupabaseConfigured()) {
    try {
      const news = await readSupabaseNews();
      if (news) return sortByDateDesc(withUniqueSlugs(news));
    } catch (error) {
      console.warn(
        "[noticias] No se pudo leer Supabase. Se usan los datos locales.",
        error instanceof Error ? error.message : error,
      );
    }
  }

  return sortByDateDesc(withUniqueSlugs(await readLocalNews()));
}

export async function getPublicNews() {
  return (await getNews()).filter(isArticlePublic);
}

/** Noticias públicas, sin las columnas de opinión y vigentes en los listados. */
export async function getPublicNewsArticles() {
  return (await getPublicNews()).filter(
    (article) => !article.opinion && isArticleRecent(article),
  );
}

/**
 * Notas públicas que todavía entran en portada, secciones, opinión y sitemap.
 * El detalle de una nota vieja sigue funcionando por su URL directa.
 */
export async function getRecentPublicNews() {
  return (await getPublicNews()).filter((article) => isArticleRecent(article));
}

export async function getOpinionNews(
  limit?: number,
  options: { homeOnly?: boolean } = {},
) {
  const opinions = (await getPublicNews()).filter(
    (article) =>
      article.opinion &&
      isArticleRecent(article) &&
      (!options.homeOnly || article.showOnHome),
  );

  return typeof limit === "number" ? opinions.slice(0, limit) : opinions;
}

export async function getNewsById(id: string) {
  const news = await getNews();
  return news.find((article) => article.id === id) ?? null;
}

export async function getNewsBySlug(slug: string) {
  const news = await getPublicNews();
  return news.find((article) => article.slug === slug) ?? null;
}

export async function getNewsByCategory(category: string) {
  const news = await getPublicNewsArticles();
  return news.filter(
    (article) => article.category === category && article.showInSection,
  );
}

export async function getSectionNews(category: string) {
  const articles = await getNewsByCategory(category);
  const main =
    articles.find((article) => article.sectionFeatured) ?? articles[0] ?? null;

  return {
    main,
    rest: main ? articles.filter((article) => article.id !== main.id) : [],
  };
}

export async function getBreakingNews(
  limit = 6,
  options: { homeOnly?: boolean } = {},
) {
  const news = await getPublicNewsArticles();
  return news
    .filter(
      (article) =>
        isBreakingActive(article) &&
        (!options.homeOnly || article.showOnHome),
    )
    .slice(0, limit);
}

export async function getHomeNews() {
  const news = (await getPublicNewsArticles()).filter(
    (article) => article.showOnHome,
  );
  const featured = news.find((article) => article.featured) ?? news[0] ?? null;
  const featuredId = featured?.id;

  const activeBreaking = news.filter(
    (article) => isBreakingActive(article) && article.id !== featuredId,
  );
  const regularPool = news.filter(
    (article) => !isBreakingActive(article) && article.id !== featuredId,
  );

  const breaking = activeBreaking.slice(0, 6);
  // Las alertas activas también forman parte de "Más noticias". Se incluyen
  // todas y luego se completa con las notas regulares más recientes.
  const secondary = sortByDateDesc([
    ...activeBreaking,
    ...regularPool.slice(0, 6),
  ]);

  return { news, featured, breaking, secondary };
}

/**
 * Registra la nota en la cola de redes (con deduplicación) y dispara una
 * pasada del planificador. Nunca interrumpe el guardado de la noticia: si la
 * cola falla, se registra un aviso y la operación principal continúa.
 */
async function queueArticleInSocial(article: NewsArticle | null) {
  if (!article) return;

  try {
    const { syncSocialQueueForArticle } = await import("./social-queue");
    const result = await syncSocialQueueForArticle(article);
    if (result.action === "disabled") return;

    const { triggerSocialQueueProcessing } = await import("./social-trigger");
    triggerSocialQueueProcessing("noticia");
  } catch (error) {
    console.warn(
      "[redes] No se pudo encolar la noticia.",
      error instanceof Error ? error.message : error,
    );
  }
}

export async function createNews(input: NewsInput) {
  if (!isRealNewsImage(input.image)) {
    throw new Error(REAL_IMAGE_REQUIRED_MESSAGE);
  }

  const now = new Date().toISOString();

  if (isSupabaseWriteEnabled()) {
    const existing = (await readSupabaseNews()) ?? [];
    const used = new Set(existing.map((article) => article.slug));
    const slug = uniqueSlug(slugify(input.title), used, randomUUID());
    const article = await insertNoticia(input, slug, now);

    if (article.featured) {
      await unsetOtherFeatured(article.id);
    }

    if (article.sectionFeatured) {
      await unsetOtherSectionFeatured(article.category, article.id);
    }

    await queueArticleInSocial(article);
    return article;
  }

  const created = await mutateLocal((news) => {
    const article: NewsArticle = {
      id: randomUUID(),
      slug: uniqueSlug(slugify(input.title), new Set(news.map((item) => item.slug)), randomUUID()),
      title: input.title,
      volanta: input.volanta?.trim() || "",
      excerpt: input.excerpt,
      category: input.category,
      image: input.image,
      publishedAt: input.publishedAt,
      body: serializeNewsBody({
        v: 1,
        author: input.author,
        volanta: input.volanta?.trim() || "",
        sources: sanitizeSources(input.sources),
        opinion: input.opinion,
        showOnHome: input.showOnHome !== false,
        showInSection: input.showInSection !== false,
        sectionFeatured: input.opinion ? false : input.sectionFeatured,
        importanceScore: parseImportanceScore(input.importanceScore),
        updatedAt: now,
        blocks: parseNewsBody(input.body).document.blocks,
      }),
      sources: sanitizeSources(input.sources),
      author: input.author,
      featured: input.opinion ? false : input.featured,
      sectionFeatured: input.opinion ? false : input.sectionFeatured,
      breaking: input.opinion ? false : input.breaking,
      opinion: input.opinion,
      showOnHome: input.showOnHome !== false,
      showInSection: input.showInSection !== false,
      importanceScore: parseImportanceScore(input.importanceScore),
      createdAt: now,
      updatedAt: now,
    };

    if (article.featured) {
      unsetOtherFeaturedLocal(news);
    }

    if (article.sectionFeatured) {
      unsetOtherSectionFeaturedLocal(news, article.category);
    }

    news.push(article);
    return article;
  });

  await queueArticleInSocial(created);
  return created;
}

export async function updateNews(id: string, input: NewsInput) {
  if (!isRealNewsImage(input.image)) {
    throw new Error(REAL_IMAGE_REQUIRED_MESSAGE);
  }

  const now = new Date().toISOString();

  if (isSupabaseWriteEnabled()) {
    const client = getSupabaseServerClient();
    if (!client) {
      throw new Error(
        "Falta SUPABASE_SERVICE_ROLE_KEY para guardar noticias en Supabase.",
      );
    }

    const existing = await getNewsById(id);
    if (!existing) return null;

    const doc = parseNewsBody(input.body).document;
    const importanceScore = parseImportanceScore(
      input.importanceScore ?? existing.importanceScore ?? doc.importanceScore,
    );
    const body = serializeNewsBody({
      ...doc,
      v: 1,
      slug: existing.slug,
      author: input.author,
      volanta: input.volanta?.trim() || "",
      sources: sanitizeSources(input.sources),
      opinion: input.opinion,
      showOnHome: input.showOnHome !== false,
      showInSection: input.showInSection !== false,
      sectionFeatured: input.opinion ? false : input.sectionFeatured,
      importanceScore,
      updatedAt: now,
    });

    const { data, error } = await client
      .from("noticias")
      .update({
        titulo: input.title,
        bajada: input.excerpt,
        categoria: input.category,
        imagen: input.image,
        cuerpo: body,
        destacada: input.opinion ? false : input.featured,
        ultimo_momento: input.opinion ? false : input.breaking,
        creada_en: input.publishedAt,
      })
      .eq("id", id)
      .select(NEWS_COLUMNS)
      .maybeSingle();

    if (error) {
      throw new Error(`Supabase no pudo guardar la noticia: ${error.message}`);
    }

    if (!data) return null;

    if (input.featured && !input.opinion) {
      await unsetOtherFeatured(id);
    }

    if (input.sectionFeatured && !input.opinion) {
      await unsetOtherSectionFeatured(input.category, id);
    }

    const updated = rowToArticle(data as NoticiaRow);
    await queueArticleInSocial(updated);
    return updated;
  }

  const updated = await mutateLocal((news) => {
    const article = news.find((item) => item.id === id);
    if (!article) return null;

    const doc = parseNewsBody(input.body).document;
    const importanceScore = parseImportanceScore(
      input.importanceScore ?? article.importanceScore ?? doc.importanceScore,
    );
    const body = serializeNewsBody({
      ...doc,
      v: 1,
      slug: article.slug,
      author: input.author,
      volanta: input.volanta?.trim() || "",
      sources: sanitizeSources(input.sources),
      opinion: input.opinion,
      showOnHome: input.showOnHome !== false,
      showInSection: input.showInSection !== false,
      sectionFeatured: input.opinion ? false : input.sectionFeatured,
      importanceScore,
      updatedAt: now,
    });

    if (!input.opinion && input.featured) {
      unsetOtherFeaturedLocal(news, id);
    }

    if (!input.opinion && input.sectionFeatured) {
      unsetOtherSectionFeaturedLocal(news, input.category, id);
    }

    article.title = input.title;
    article.volanta = input.volanta?.trim() || "";
    article.excerpt = input.excerpt;
    article.category = input.category;
    article.image = input.image;
    article.publishedAt = input.publishedAt;
    article.body = body;
    article.sources = sanitizeSources(input.sources);
    article.author = input.author;
    article.featured = input.opinion ? false : input.featured;
    article.sectionFeatured = input.opinion ? false : input.sectionFeatured;
    article.breaking = input.opinion ? false : input.breaking;
    article.opinion = input.opinion;
    article.showOnHome = input.showOnHome !== false;
    article.showInSection = input.showInSection !== false;
    article.importanceScore = importanceScore;
    article.updatedAt = now;

    return article;
  });

  await queueArticleInSocial(updated);
  return updated;
}

/**
 * Marca una nota como principal de portada y desmarca el resto. La usa la
 * edición diaria cuando detecta el tema de consenso entre los medios.
 */
export async function setFeaturedNews(id: string) {
  const now = new Date().toISOString();

  if (isSupabaseWriteEnabled()) {
    const client = getSupabaseServerClient();
    if (!client) return null;

    const { error: clearError } = await client
      .from("noticias")
      .update({ destacada: false })
      .eq("destacada", true);

    if (clearError) {
      throw new Error(
        `Supabase no pudo desmarcar la nota principal anterior: ${clearError.message}`,
      );
    }

    const { data, error } = await client
      .from("noticias")
      .update({ destacada: true })
      .eq("id", id)
      .select(NEWS_COLUMNS)
      .maybeSingle();

    if (error) {
      throw new Error(
        `Supabase no pudo marcar la nota principal: ${error.message}`,
      );
    }

    return data ? rowToArticle(data as NoticiaRow) : null;
  }

  return mutateLocal((news) => {
    const article = news.find((item) => item.id === id);
    if (!article) return null;

    unsetOtherFeaturedLocal(news, id);
    article.featured = true;
    article.updatedAt = now;
    return article;
  });
}

export async function setNewsVisibility(
  id: string,
  patch: { showOnHome?: boolean; showInSection?: boolean },
) {
  const now = new Date().toISOString();

  if (isSupabaseWriteEnabled()) {
    const client = getSupabaseServerClient();
    if (!client) return null;

    const { data: raw, error } = await client
      .from("noticias")
      .select(NEWS_COLUMNS)
      .eq("id", id)
      .maybeSingle();

    if (error) {
      throw new Error(
        `Supabase no pudo leer la noticia: ${error.message}`,
      );
    }

    if (!raw) return null;

    const current = rowToArticle(raw as NoticiaRow);
    const parsed = parseNewsBody(current.body);
    const body = serializeNewsBody({
      ...parsed.document,
      showOnHome:
        typeof patch.showOnHome === "boolean"
          ? patch.showOnHome
          : current.showOnHome,
      showInSection:
        typeof patch.showInSection === "boolean"
          ? patch.showInSection
          : current.showInSection,
      updatedAt: now,
    });

    const { data, error: updateError } = await client
      .from("noticias")
      .update({ cuerpo: body })
      .eq("id", id)
      .select(NEWS_COLUMNS)
      .maybeSingle();

    if (updateError) {
      throw new Error(
        `Supabase no pudo actualizar la visibilidad: ${updateError.message}`,
      );
    }

    const updated = data ? rowToArticle(data as NoticiaRow) : null;
    await queueArticleInSocial(updated);
    return updated;
  }

  const updated = await mutateLocal((news) => {
    const article = news.find((item) => item.id === id);
    if (!article) return null;

    if (typeof patch.showOnHome === "boolean") {
      article.showOnHome = patch.showOnHome;
    }

    if (typeof patch.showInSection === "boolean") {
      article.showInSection = patch.showInSection;
    }

    article.updatedAt = now;
    return article;
  });

  await queueArticleInSocial(updated);
  return updated;
}

export async function deleteNews(id: string) {
  if (isSupabaseWriteEnabled()) {
    const client = getSupabaseServerClient();
    if (!client) return false;

    const { error, count } = await client
      .from("noticias")
      .delete({ count: "exact" })
      .eq("id", id);

    if (error) {
      throw new Error(`Supabase no pudo eliminar la noticia: ${error.message}`);
    }

    return (count ?? 0) > 0;
  }

  return mutateLocal((news) => {
    const index = news.findIndex((article) => article.id === id);
    if (index === -1) return false;

    news.splice(index, 1);
    return true;
  });
}

/** Texto plano para buscadores, tiempos de lectura y el newsletter. */
export function getArticleText(article: NewsArticle) {
  const blocks = parseNewsBody(article.body).document.blocks as NewsBlock[];
  return getPlainTextFromBlocks(blocks);
}
