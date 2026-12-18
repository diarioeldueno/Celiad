import { connection } from "next/server";
import { toArgentinaIso } from "@/lib/format";
import { getPublicNews } from "@/lib/news";
import { SITE_NAME } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site-url";
import { escapeXml } from "@/lib/xml";

const NEWS_WINDOW_MS = 48 * 60 * 60 * 1000;
const MAX_NEWS_ITEMS = 1000;
const FUTURE_TOLERANCE_MS = 60 * 1000;

function validTimestamp(value: string) {
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : NaN;
}

/**
 * Sitemap de Google News: notas públicas de las últimas 48 horas con la
 * estructura oficial `<news:news>` y fecha de publicación en horario argentino.
 */
export async function GET() {
  await connection();

  const now = Date.now();
  const since = now - NEWS_WINDOW_MS;

  const articles = (await getPublicNews())
    .filter((article) => {
      const time = validTimestamp(article.publishedAt);
      return (
        Number.isFinite(time) &&
        time >= since &&
        time <= now + FUTURE_TOLERANCE_MS
      );
    })
    .sort(
      (a, b) =>
        validTimestamp(b.publishedAt) - validTimestamp(a.publishedAt),
    )
    .slice(0, MAX_NEWS_ITEMS);

  const entries = articles
    .map((article) => {
      const loc = absoluteUrl(`/noticias/${article.slug}`);
      const publicationDate =
        toArgentinaIso(article.publishedAt) || article.publishedAt;
      const lastModified =
        toArgentinaIso(article.updatedAt || article.publishedAt) ||
        article.updatedAt ||
        article.publishedAt;

      return [
        "  <url>",
        `    <loc>${escapeXml(loc)}</loc>`,
        `    <lastmod>${escapeXml(lastModified)}</lastmod>`,
        "    <news:news>",
        "      <news:publication>",
        `        <news:name>${escapeXml(SITE_NAME)}</news:name>`,
        "        <news:language>es</news:language>",
        "      </news:publication>",
        `      <news:publication_date>${escapeXml(
          publicationDate,
        )}</news:publication_date>`,
        `      <news:title>${escapeXml(article.title)}</news:title>`,
        "    </news:news>",
        "  </url>",
      ].join("\n");
    })
    .join("\n");

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">',
    entries,
    "</urlset>",
  ]
    .filter(Boolean)
    .join("\n")
    .concat("\n");

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control":
        "public, max-age=0, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
