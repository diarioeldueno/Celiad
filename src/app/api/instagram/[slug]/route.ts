import { connection } from "next/server";
import { buildInstagramAssets } from "@/lib/instagram";
import { findInstagramArticle } from "@/lib/instagram-server";

type InstagramManifestRouteProps = {
  params: Promise<{ slug: string }>;
};

/**
 * Manifiesto de las piezas de Instagram de una nota. Devuelve en una sola
 * respuesta el caption y las URLs del post (1080×1350) y de la historia
 * (1080×1920) para poder publicarlas en simultáneo.
 */
export async function GET(
  _request: Request,
  { params }: InstagramManifestRouteProps,
) {
  await connection();

  const { slug } = await params;
  const lookup = await findInstagramArticle(slug);

  if (!lookup) {
    return Response.json(
      { error: "No encontramos esa nota." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const assets = buildInstagramAssets(lookup.article);

  return Response.json(
    {
      article: {
        id: lookup.article.id,
        slug: lookup.article.slug,
        title: lookup.article.title,
        excerpt: lookup.article.excerpt,
        url: assets.articleUrl,
        publishedAt: lookup.article.publishedAt,
        updatedAt: lookup.article.updatedAt,
        public: lookup.isPublic,
      },
      caption: assets.caption,
      post: assets.post,
      story: assets.story,
    },
    {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "application/json; charset=utf-8",
      },
    },
  );
}
