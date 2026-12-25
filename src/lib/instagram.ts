import type { NewsArticle } from "./news-types";
import { absoluteUrl } from "./site-url";

export const INSTAGRAM_FORMATS = {
  post: {
    format: "post",
    label: "Post de feed",
    aspect: "4:5",
    width: 1080,
    height: 1350,
  },
  story: {
    format: "story",
    label: "Historia",
    aspect: "9:16",
    width: 1080,
    height: 1920,
  },
} as const;

export type InstagramFormat = keyof typeof INSTAGRAM_FORMATS;

export const INSTAGRAM_CAPTION_CTA =
  "Leé la nota completa en el link de la bio.";

export function isInstagramFormat(value: string): value is InstagramFormat {
  return value === "post" || value === "story";
}

export function buildInstagramArticleUrl(
  article: Pick<NewsArticle, "slug">,
) {
  return absoluteUrl(`/noticias/${article.slug}`);
}

/**
 * Texto listo para pegar en la descripción del post de Instagram:
 * bajada/resumen, llamado a la acción y enlace directo a la nota.
 */
export function buildInstagramCaption(
  article: Pick<NewsArticle, "slug" | "title" | "excerpt">,
) {
  const excerpt = article.excerpt?.trim() || article.title.trim();
  const url = buildInstagramArticleUrl(article);

  return [excerpt, INSTAGRAM_CAPTION_CTA, url].filter(Boolean).join("\n\n");
}

export type InstagramAssetVariant = {
  format: InstagramFormat;
  label: string;
  aspect: string;
  width: number;
  height: number;
  /** Ruta relativa para previews dentro del panel. */
  path: string;
  /** Ruta relativa con Content-Disposition attachment. */
  downloadPath: string;
  /** URL absoluta en el dominio público. */
  url: string;
  downloadUrl: string;
};

export type InstagramAssets = {
  /** Ruta relativa del manifiesto JSON. */
  manifestPath: string;
  manifestUrl: string;
  articleUrl: string;
  caption: string;
  post: InstagramAssetVariant;
  story: InstagramAssetVariant;
};

function buildVariant(
  slug: string,
  format: InstagramFormat,
  version: string,
): InstagramAssetVariant {
  const meta = INSTAGRAM_FORMATS[format];
  const base = `/api/instagram/${encodeURIComponent(slug)}/${format}`;
  const query = `v=${encodeURIComponent(version)}`;
  const downloadQuery = `download=1&${query}`;
  const path = `${base}?${query}`;
  const downloadPath = `${base}?${downloadQuery}`;

  return {
    format: meta.format,
    label: meta.label,
    aspect: meta.aspect,
    width: meta.width,
    height: meta.height,
    path,
    downloadPath,
    url: absoluteUrl(path),
    downloadUrl: absoluteUrl(downloadPath),
  };
}

/**
 * Piezas de Instagram de una nota: post 1080×1350 e historia 1080×1920,
 * siempre generadas en simultáneo desde la misma información.
 */
export function buildInstagramAssets(
  article: Pick<
    NewsArticle,
    "slug" | "title" | "excerpt" | "updatedAt" | "publishedAt"
  >,
): InstagramAssets {
  const slug = encodeURIComponent(article.slug);
  const version = article.updatedAt || article.publishedAt || "1";
  const manifestPath = `/api/instagram/${slug}`;

  return {
    manifestPath,
    manifestUrl: absoluteUrl(manifestPath),
    articleUrl: buildInstagramArticleUrl(article),
    caption: buildInstagramCaption(article),
    post: buildVariant(article.slug, "post", version),
    story: buildVariant(article.slug, "story", version),
  };
}
