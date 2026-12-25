import { connection } from "next/server";
import { isInstagramFormat } from "@/lib/instagram";
import { renderInstagramAsset } from "@/lib/instagram-image";
import { findInstagramArticle } from "@/lib/instagram-server";

type InstagramImageRouteProps = {
  params: Promise<{ slug: string; format: string }>;
};

/**
 * PNG listo para Instagram. `post` genera 1080×1350 (4:5) y `story`
 * 1080×1920 (9:16), ambos a partir de la misma nota y el mismo diseño.
 * Con `?download=1` se descarga como archivo.
 */
export async function GET(
  request: Request,
  { params }: InstagramImageRouteProps,
) {
  await connection();

  const { slug, format } = await params;

  if (!isInstagramFormat(format)) {
    return new Response("Formato de Instagram no válido.", { status: 404 });
  }

  const lookup = await findInstagramArticle(slug);
  if (!lookup) {
    return new Response("No encontramos esa nota.", { status: 404 });
  }

  const url = new URL(request.url);
  const download = url.searchParams.get("download") === "1";

  return renderInstagramAsset(lookup.article, format, {
    download,
    publicCache: lookup.isPublic,
  });
}
