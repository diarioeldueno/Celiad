import { connection } from "next/server";
import { getPublicNews } from "@/lib/news";
import { buildXShareLink } from "@/lib/share-x";
import { absoluteUrl, getSiteUrl } from "@/lib/site-url";
import { escapeXml } from "@/lib/xml";

/**
 * Tope de publicaciones diarias en el feed; configurable por entorno.
 *
 * La ruta es dinámica en cada request: `connection()` dentro del handler lo
 * garantiza con Cache Components de Next 16, que no admite el segment config
 * `dynamic = "force-dynamic"` en route handlers.
 */
const DEFAULT_MAX_POSTS_PER_DAY = 12;
const X_WINDOW_MS = 24 * 60 * 60 * 1000;
const MIN_IMPORTANCE_SCORE = 7;
const FUTURE_TOLERANCE_MS = 60 * 1000;

function resolveDailyLimit() {
  const raw = process.env.X_MAX_POSTS_PER_DAY?.trim();
  if (!raw) return DEFAULT_MAX_POSTS_PER_DAY;

  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_MAX_POSTS_PER_DAY;
  }

  return parsed;
}

function validTimestamp(value: string) {
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : NaN;
}

/**
 * Feed RSS pensado para automatizar publicaciones en X.
 *
 * Toma las notas públicas de las últimas 24 horas con importanceScore >= 7,
 * ordenadas por relevancia y fecha, con un tope diario configurable. El título
 * del ítem es exactamente el mismo texto que usa el botón "Compartir en X".
 */
export async function GET() {
  await connection();

  const now = Date.now();
  const since = now - X_WINDOW_MS;
  const limit = resolveDailyLimit();

  const articles = (await getPublicNews())
    .filter((article) => {
      const time = validTimestamp(article.publishedAt);
      return (
        Number.isFinite(time) &&
        time >= since &&
        time <= now + FUTURE_TOLERANCE_MS &&
        article.importanceScore >= MIN_IMPORTANCE_SCORE
      );
    })
    .sort((a, b) => {
      if (b.importanceScore !== a.importanceScore) {
        return b.importanceScore - a.importanceScore;
      }
      return validTimestamp(b.publishedAt) - validTimestamp(a.publishedAt);
    })
    .slice(0, limit);

  const siteUrl = getSiteUrl();
  const items = articles
    .map((article) => {
      const url = absoluteUrl(`/noticias/${article.slug}`);
      const share = buildXShareLink({ title: article.title, url });
      const description = article.excerpt?.trim() || article.title;

      return [
        "    <item>",
        `      <title>${escapeXml(share.text)}</title>`,
        `      <link>${escapeXml(share.url)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(share.url)}</guid>`,
        `      <description>${escapeXml(description)}</description>`,
        `      <pubDate>${new Date(article.publishedAt).toUTCString()}</pubDate>`,
        "    </item>",
      ].join("\n");
    })
    .join("\n");

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    `    <title>${escapeXml("CELIAD | Noticias de Argentina y el mundo")}</title>`,
    `    <link>${escapeXml(siteUrl)}</link>`,
    `    <description>${escapeXml(
      "Noticias de política, economía, internacional, deportes, sociedad, cultura, educación, salud, tecnología, ciencia e informes especiales.",
    )}</description>`,
    "    <language>es-AR</language>",
    `    <lastBuildDate>${new Date(now).toUTCString()}</lastBuildDate>`,
    `    <atom:link href="${escapeXml(
      absoluteUrl("/rss-x.xml"),
    )}" rel="self" type="application/rss+xml" />`,
    items,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control":
        "public, max-age=0, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
