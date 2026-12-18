import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { CATEGORIES } from "@/lib/categories";
import { isRealNewsImage } from "@/lib/news-image";
import { getPublicNews } from "@/lib/news";
import { absoluteUrl, toAbsoluteUrl } from "@/lib/site-url";

function validDate(value: string | undefined, fallback: Date) {
  if (!value) return fallback;

  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : fallback;
}

/**
 * Sitemap general. Se arma en cada request para que las notas nuevas aparezcan
 * sin esperar un redeploy. Incluye portada, secciones, páginas institucionales,
 * newsletters y todas las notas públicas con su imagen principal.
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
      url: absoluteUrl("/newsletters"),
      lastModified: latestDate,
      changeFrequency: "daily",
      priority: 0.5,
    },
    {
      url: absoluteUrl("/edicion-impresa"),
      lastModified: latestDate,
      changeFrequency: "daily",
      priority: 0.5,
    },
    {
      url: absoluteUrl("/quienes-somos"),
      lastModified: latestDate,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: absoluteUrl("/equipo"),
      lastModified: latestDate,
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: absoluteUrl("/trabaja-con-nosotros"),
      lastModified: latestDate,
      changeFrequency: "weekly",
      priority: 0.3,
    },
    {
      url: absoluteUrl("/publicidad"),
      lastModified: latestDate,
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: absoluteUrl("/contacto"),
      lastModified: latestDate,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: absoluteUrl("/terminos-y-condiciones"),
      lastModified: latestDate,
      changeFrequency: "yearly",
      priority: 0.2,
    },
    {
      url: absoluteUrl("/privacidad"),
      lastModified: latestDate,
      changeFrequency: "yearly",
      priority: 0.2,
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
    ...(isRealNewsImage(article.image)
      ? { images: [toAbsoluteUrl(article.image)] }
      : {}),
  }));

  return [...staticRoutes, ...sectionRoutes, ...articleRoutes];
}
