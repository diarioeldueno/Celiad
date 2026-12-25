/* eslint-disable @next/next/no-img-element -- Satori/ImageResponse no usa next/image */
import { promises as fs } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { isRealNewsImage } from "./news-image";
import type { NewsArticle } from "./news-types";
import type { InstagramFormat } from "./instagram";
import { INSTAGRAM_FORMATS } from "./instagram";
import { getSiteUrl } from "./site-url";

const COLORS = {
  brand: "#c8102e",
  brandDark: "#a30d26",
  navy: "#0c1f33",
  paper: "#fbfaf6",
  ink: "#1a1a1a",
  rule: "#e5e0d6",
} as const;

const COVER_TIMEOUT_MS = 9_000;
const MAX_COVER_BYTES = 12 * 1024 * 1024;
const MAX_COVER_EDGE = 1600;
const COVER_JPEG_QUALITY = 86;
const BROWSER_HEADERS = {
  // Preferimos JPEG/PNG: Satori incrusta WebP en el SVG pero el rasterizador
  // no siempre lo dibuja, y AVIF directamente no está soportado.
  Accept: "image/jpeg,image/png;q=0.9,image/*;q=0.8",
  "Accept-Language": "es-AR,es;q=0.9,en;q=0.8",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

type Layout = {
  width: number;
  height: number;
  topHeight: number;
  padding: string;
  kickerSize: number;
  kickerSpacing: number;
  kickerSquare: number;
  headerGap: number;
  titleSpacing: number;
  footerGap: number;
  logoSize: number;
  wordmarkSize: number;
  domainSize: number;
};

const LAYOUTS: Record<InstagramFormat, Layout> = {
  post: {
    width: INSTAGRAM_FORMATS.post.width,
    height: INSTAGRAM_FORMATS.post.height,
    topHeight: INSTAGRAM_FORMATS.post.height / 2,
    padding: "44px 64px 44px 64px",
    kickerSize: 23,
    kickerSpacing: 4.5,
    kickerSquare: 22,
    headerGap: 24,
    titleSpacing: -1.4,
    footerGap: 20,
    logoSize: 90,
    wordmarkSize: 39,
    domainSize: 27,
  },
  story: {
    width: INSTAGRAM_FORMATS.story.width,
    height: INSTAGRAM_FORMATS.story.height,
    topHeight: INSTAGRAM_FORMATS.story.height / 2,
    // 300 px de margen inferior seguro para la barra de respuesta de Instagram
    // y el sticker de enlace; el texto nunca invade esa zona.
    padding: "54px 72px 300px 72px",
    kickerSize: 25,
    kickerSpacing: 5,
    kickerSquare: 24,
    headerGap: 28,
    titleSpacing: -1.5,
    footerGap: 22,
    logoSize: 100,
    wordmarkSize: 44,
    domainSize: 31,
  },
};

type FontSet = {
  playfairBold: Buffer;
  playfairExtraBold: Buffer;
  interSemiBold: Buffer;
  interBold: Buffer;
};

let fontSetPromise: Promise<FontSet> | null = null;
let logoPromise: Promise<string | null> | null = null;

async function readPublicFile(fileName: string) {
  const localPath = path.join(process.cwd(), "public", fileName);

  try {
    return await fs.readFile(localPath);
  } catch (error) {
    // En entornos serverless el archivo puede estar solo en el CDN público.
    const fallbackUrl = new URL(`/${fileName}`, `${getSiteUrl()}/`).toString();
    const response = await fetch(fallbackUrl).catch(() => null);

    if (!response?.ok) throw error;

    return Buffer.from(await response.arrayBuffer());
  }
}

function loadFonts(): Promise<FontSet> {
  if (!fontSetPromise) {
    fontSetPromise = Promise.all([
      readPublicFile("fonts/playfair-display-700.woff"),
      readPublicFile("fonts/playfair-display-800.woff"),
      readPublicFile("fonts/inter-600.woff"),
      readPublicFile("fonts/inter-700.woff"),
    ])
      .then(([playfairBold, playfairExtraBold, interSemiBold, interBold]) => ({
        playfairBold,
        playfairExtraBold,
        interSemiBold,
        interBold,
      }))
      .catch((error) => {
        fontSetPromise = null;
        throw error;
      });
  }

  return fontSetPromise;
}

function loadLogoDataUri() {
  if (!logoPromise) {
    logoPromise = readPublicFile("logo-celiad.png")
      .then((buffer) => `data:image/png;base64,${buffer.toString("base64")}`)
      .catch(() => null);
  }

  return logoPromise;
}

function detectImageMime(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;

  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "image/png";
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  if (
    buffer.toString("ascii", 0, 6) === "GIF87a" ||
    buffer.toString("ascii", 0, 6) === "GIF89a"
  ) {
    return "image/gif";
  }
  if (buffer.toString("ascii", 4, 8) === "ftyp") {
    const brand = buffer.toString("ascii", 8, 12);
    if (brand === "avif" || brand === "avis") return "image/avif";
  }

  return null;
}

function resolveCoverReferer(article: NewsArticle, src: string) {
  try {
    const imageHost = new URL(src).host;
    const matchingSource = article.sources.find((source) => {
      try {
        return new URL(source.url).host === imageHost;
      } catch {
        return false;
      }
    });
    if (matchingSource) return matchingSource.url;
    return `${new URL(src).origin}/`;
  } catch {
    return undefined;
  }
}

async function loadCoverBuffer(
  article: NewsArticle,
): Promise<Buffer | null> {
  const src = article.image?.trim() ?? "";
  if (!isRealNewsImage(src)) return null;

  if (src.startsWith("/")) {
    try {
      const publicDir = path.resolve(process.cwd(), "public");
      const cleanPath = decodeURIComponent(src.split(/[?#]/)[0]);
      const filePath = path.resolve(publicDir, `.${cleanPath}`);
      const relative = path.relative(publicDir, filePath);

      if (relative.startsWith("..") || path.isAbsolute(relative)) return null;

      const buffer = await fs.readFile(filePath);
      if (buffer.length === 0 || buffer.length > MAX_COVER_BYTES) return null;
      return buffer;
    } catch {
      return null;
    }
  }

  if (!/^https?:\/\//i.test(src)) return null;

  try {
    const referer = resolveCoverReferer(article, src);
    const response = await fetch(src, {
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(COVER_TIMEOUT_MS),
      headers: {
        ...BROWSER_HEADERS,
        ...(referer ? { Referer: referer } : {}),
      },
    });

    if (!response.ok) return null;

    const contentType = (
      response.headers.get("content-type") ?? ""
    ).toLowerCase();
    if (
      contentType &&
      !contentType.startsWith("image/") &&
      !contentType.includes("octet-stream") &&
      !contentType.includes("binary")
    ) {
      return null;
    }

    const declared = Number(response.headers.get("content-length") ?? "0");
    if (Number.isFinite(declared) && declared > MAX_COVER_BYTES) return null;

    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MAX_COVER_BYTES) {
      return null;
    }

    return Buffer.from(arrayBuffer);
  } catch {
    return null;
  }
}

async function normalizeCover(
  buffer: Buffer,
  mime: string,
): Promise<{ buffer: Buffer; mime: string } | null> {
  // Sharp viene con Next (dependencia opcional de next/image). Normalizamos a
  // JPEG para orientar según EXIF, achicar el data URI y garantizar que el
  // rasterizador dibuje cualquier formato de origen (WebP, AVIF, GIF).
  try {
    const { default: sharp } = await import("sharp");
    const normalized = await sharp(buffer)
      .rotate()
      .resize({
        width: MAX_COVER_EDGE,
        height: MAX_COVER_EDGE,
        fit: "inside",
        withoutEnlargement: true,
      })
      .flatten({ background: COLORS.navy })
      .jpeg({ quality: COVER_JPEG_QUALITY })
      .toBuffer();

    if (normalized.length > 0 && normalized.length <= MAX_COVER_BYTES) {
      return { buffer: normalized, mime: "image/jpeg" };
    }
  } catch {
    // Sin sharp solo incrustamos JPEG/PNG; el resto cae al respaldo de marca.
  }

  if (mime === "image/jpeg" || mime === "image/png") {
    return { buffer, mime };
  }

  return null;
}

async function loadCoverDataUri(article: NewsArticle) {
  const buffer = await loadCoverBuffer(article);
  if (!buffer) return null;

  const mime = detectImageMime(buffer);
  if (!mime) return null;

  const normalized = await normalizeCover(buffer, mime);
  if (!normalized) return null;

  return `data:${normalized.mime};base64,${normalized.buffer.toString("base64")}`;
}

function titleFontSize(title: string) {
  const length = title.length;

  if (length <= 40) return 82;
  if (length <= 64) return 74;
  if (length <= 88) return 68;
  if (length <= 112) return 62;
  if (length <= 140) return 56;
  if (length <= 170) return 52;
  return 48;
}

function buildInstagramElement({
  article,
  format,
  coverUri,
  logoUri,
}: {
  article: NewsArticle;
  format: InstagramFormat;
  coverUri: string | null;
  logoUri: string | null;
}) {
  const layout = LAYOUTS[format];
  const title = article.title.trim() || "Última hora";
  const kicker = (
    article.opinion ? "Opinión" : article.category || "Actualidad"
  )
    .trim()
    .toLocaleUpperCase("es-AR");
  const titleSize = titleFontSize(title);
  const lowerHeight = layout.height - layout.topHeight;

  return (
    <div
      style={{
        width: layout.width,
        height: layout.height,
        display: "flex",
        flexDirection: "column",
        backgroundColor: COLORS.paper,
      }}
    >
      <div
        style={{
          width: layout.width,
          height: layout.topHeight,
          display: "flex",
          position: "relative",
          overflow: "hidden",
          backgroundColor: COLORS.navy,
        }}
      >
        {coverUri ? (
          <img
            src={coverUri}
            alt=""
            width={layout.width}
            height={layout.topHeight}
            style={{
              width: layout.width,
              height: layout.topHeight,
              objectFit: "cover",
              objectPosition: "center",
            }}
          />
        ) : (
          <div
            style={{
              width: layout.width,
              height: layout.topHeight,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: COLORS.navy,
              backgroundImage: `linear-gradient(135deg, ${COLORS.navy} 0%, #17324d 58%, ${COLORS.brandDark} 100%)`,
            }}
          >
            {logoUri ? (
              <img
                src={logoUri}
                alt=""
                width={280}
                height={280}
                style={{ opacity: 0.96 }}
              />
            ) : null}
          </div>
        )}
      </div>

      <div
        style={{
          width: layout.width,
          height: lowerHeight,
          display: "flex",
          flexDirection: "column",
          backgroundColor: COLORS.paper,
        }}
      >
        <div
          style={{
            width: layout.width,
            height: 8,
            display: "flex",
            backgroundColor: COLORS.brand,
          }}
        />

        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: layout.padding,
            backgroundColor: COLORS.paper,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                marginBottom: layout.headerGap,
              }}
            >
              <div
                style={{
                  width: layout.kickerSquare,
                  height: layout.kickerSquare,
                  display: "flex",
                  backgroundColor: COLORS.brand,
                  marginRight: 14,
                }}
              />
              <div
                style={{
                  display: "flex",
                  fontFamily: "Inter",
                  fontWeight: 700,
                  fontSize: layout.kickerSize,
                  letterSpacing: layout.kickerSpacing,
                  color: COLORS.brand,
                }}
              >
                {kicker}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                fontFamily: "Playfair Display",
                fontWeight: 800,
                fontSize: titleSize,
                lineHeight: 1.07,
                letterSpacing: layout.titleSpacing,
                color: COLORS.ink,
              }}
            >
              {title}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderTop: `2px solid ${COLORS.rule}`,
              paddingTop: layout.footerGap,
            }}
          >
            <div style={{ display: "flex", alignItems: "center" }}>
              {logoUri ? (
                <img
                  src={logoUri}
                  alt=""
                  width={layout.logoSize}
                  height={layout.logoSize}
                  style={{ marginLeft: -10 }}
                />
              ) : null}
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  marginLeft: logoUri ? -2 : 0,
                }}
              >
                <span
                  style={{
                    fontFamily: "Playfair Display",
                    fontWeight: 700,
                    fontSize: layout.wordmarkSize,
                    letterSpacing: -1.2,
                    color: COLORS.navy,
                  }}
                >
                  CELIAD
                </span>
                <span
                  style={{
                    fontFamily: "Playfair Display",
                    fontWeight: 700,
                    fontSize: layout.wordmarkSize,
                    color: COLORS.brand,
                    marginLeft: 4,
                  }}
                >
                  .
                </span>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center" }}>
              <div
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 999,
                  display: "flex",
                  backgroundColor: COLORS.brand,
                  marginRight: 10,
                }}
              />
              <span
                style={{
                  fontFamily: "Inter",
                  fontWeight: 700,
                  fontSize: layout.domainSize,
                  letterSpacing: 0.3,
                  color: COLORS.navy,
                }}
              >
                celiad.online
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export async function renderInstagramAsset(
  article: NewsArticle,
  format: InstagramFormat,
  options: { download?: boolean; publicCache?: boolean } = {},
) {
  const layout = LAYOUTS[format];
  const [fonts, logoUri, coverUri] = await Promise.all([
    loadFonts(),
    loadLogoDataUri(),
    loadCoverDataUri(article),
  ]);

  const safeSlug = article.slug.replace(/[^a-z0-9_-]+/gi, "-") || "nota";
  const fileName = `celiad-instagram-${safeSlug}-${format}.png`;
  const headers: Record<string, string> = {
    "Cache-Control": options.publicCache
      ? "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400"
      : "private, no-store",
  };

  if (options.download) {
    headers["Content-Disposition"] = `attachment; filename="${fileName}"`;
  }

  return new ImageResponse(
    buildInstagramElement({ article, format, coverUri, logoUri }),
    {
      width: layout.width,
      height: layout.height,
      fonts: [
        {
          name: "Playfair Display",
          data: fonts.playfairBold,
          weight: 700,
          style: "normal",
        },
        {
          name: "Playfair Display",
          data: fonts.playfairExtraBold,
          weight: 800,
          style: "normal",
        },
        {
          name: "Inter",
          data: fonts.interSemiBold,
          weight: 600,
          style: "normal",
        },
        { name: "Inter", data: fonts.interBold, weight: 700, style: "normal" },
      ],
      headers,
    },
  );
}
