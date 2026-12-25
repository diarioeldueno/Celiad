import { isAdminAuthenticated } from "./admin-auth";
import { getNews, isArticlePublic } from "./news";
import type { NewsArticle } from "./news-types";

export type InstagramArticleLookup = {
  article: NewsArticle;
  isPublic: boolean;
};

/**
 * Busca una nota por slug para generar sus piezas de Instagram. Las notas
 * ocultas solo se pueden previsualizar con una sesión editorial activa.
 */
export async function findInstagramArticle(
  slug: string,
): Promise<InstagramArticleLookup | null> {
  const article = (await getNews()).find((item) => item.slug === slug);
  if (!article) return null;

  const isPublic = isArticlePublic(article);
  if (isPublic) return { article, isPublic };

  if (await isAdminAuthenticated()) return { article, isPublic };

  return null;
}
