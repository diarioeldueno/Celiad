import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { CATEGORIES } from "@/lib/categories";
import { getPublicNews } from "@/lib/news";
import { absoluteUrl } from "@/lib/site-url";

function validDate(value: string | undefined, fallback: Date) {
  if (!value) return fallback;

  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : fallback;
}

/**
 * El sitemap se arma en cada request para que las notas nuevas aparezcan sin
 * esperar un redeploy. getPublicNews usa Supabase cuando está configurado y
 * cae al respaldo local si todavía no hay credenciales.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();

  const articles = await getPublicNews();
  const now = new Date();
  const latest = articles[0];
  const latestDate = validDate(latest?.updatedAt ?? latest?.publishedAt, now);
  const latestOpinion = articles.find((article) => article.opinion);
  const latestBreaking = articles.find((article) => article.breaking);
  const opinionDate = validDate(
    latestOpinion?.updatedAt ?? latestOpinion?.publishedAt,
    latestDate,
  );
  const breakingDate = validDate(
    latestBreaking?.updatedAt ?? latestBreaking?.publishedAt,
    latestDate,
  );

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: absoluteUrl("/"),
      lastModified: latestDate,
      changeFrequency: "hourly",
      priority: 1,
    },
    {
      url: absoluteUrl("/noticias"),
      lastModified: latestDate,
      changeFrequency: "hourly",
      priority: 0.8,
    },
    {
      url: absoluteUrl("/opinion"),
      lastModified: opinionDate,
      changeFrequency: "daily",
      priority: 0.6,
    },
    {
      url: absoluteUrl("/ultimo-momento"),
      lastModified: breakingDate,
      changeFrequency: "hourly",
      priority: 0.9,
    },
    {
      url: absoluteUrl("/edicion-impresa"),
      lastModified: latestDate,
      changeFrequency: "daily",
      priority: 0.5,
    },
  ];

  const sectionRoutes: MetadataRoute.Sitemap = CATEGORIES.map((category) => {
    const latestInSection = articles.find(
      (article) => article.category === category.name,
    );

    return {
      url: absoluteUrl(`/seccion/${category.slug}`),
      lastModified: validDate(
        latestInSection?.updatedAt ?? latestInSection?.publishedAt,
        latestDate,
      ),
      changeFrequency: "daily",
      priority: 0.7,
    };
  });

  const articleRoutes: MetadataRoute.Sitemap = articles.map((article) => ({
    url: absoluteUrl(`/noticias/${article.slug}`),
    lastModified: validDate(article.updatedAt ?? article.publishedAt, now),
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  return [...staticRoutes, ...sectionRoutes, ...articleRoutes];
}
