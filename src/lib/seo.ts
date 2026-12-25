import type { Metadata } from "next";
import { toArgentinaIso } from "./format";
import { isRealNewsImage } from "./news-image";
import type { NewsArticle } from "./news-types";
import { SOCIAL_LINKS } from "./site-config";
import { absoluteUrl, getSiteUrl, toAbsoluteUrl } from "./site-url";

export const SITE_NAME = "CELIAD";
export const SITE_LOCALE = "es_AR";
export const SITE_DESCRIPTION =
  "Noticias de política, economía, internacional, deportes, sociedad, cultura, educación, salud, tecnología, ciencia e informes especiales. Opinión y periodismo independiente desde Buenos Aires.";

export const DEFAULT_OG_IMAGE_PATH = "/og-image.png";
export const DEFAULT_OG_IMAGE_ALT =
  "CELIAD, periodismo independiente desde Buenos Aires";
export const DEFAULT_OG_IMAGE_WIDTH = 1200;
export const DEFAULT_OG_IMAGE_HEIGHT = 630;
export const LOGO_PATH = "/logo-celiad.png";
export const LOGO_WIDTH = 1024;
export const LOGO_HEIGHT = 1024;

const RSS_ALTERNATE_TITLE = "CELIAD | Últimas noticias";
const RSS_ALTERNATE_TYPE = "application/rss+xml";

type MetadataImage = {
  url: string;
  alt?: string;
  width?: number;
  height?: number;
};

type BuildPageMetadataInput = {
  title: string;
  description: string;
  path: string;
  /** Ignora la plantilla "%s | CELIAD" y usa el título tal cual. */
  absoluteTitle?: boolean;
  image?: MetadataImage;
  type?: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
  authors?: string[];
  section?: string;
  tags?: string[];
  noIndex?: boolean;
  noFollow?: boolean;
};

function socialTitleFor(title: string, absoluteTitle: boolean) {
  if (absoluteTitle || title.includes(SITE_NAME)) return title;
  return `${title} | ${SITE_NAME}`;
}

function defaultImage(): Required<MetadataImage> {
  return {
    url: absoluteUrl(DEFAULT_OG_IMAGE_PATH),
    alt: DEFAULT_OG_IMAGE_ALT,
    width: DEFAULT_OG_IMAGE_WIDTH,
    height: DEFAULT_OG_IMAGE_HEIGHT,
  };
}

function resolveOgImage(image: MetadataImage | undefined) {
  if (!image?.url) return defaultImage();

  const resolvedUrl = toAbsoluteUrl(image.url);
  return {
    url: resolvedUrl,
    alt: image.alt?.trim() || DEFAULT_OG_IMAGE_ALT,
    ...(typeof image.width === "number" ? { width: image.width } : {}),
    ...(typeof image.height === "number" ? { height: image.height } : {}),
  };
}

/**
 * Metadata común para páginas públicas: título único, description, canonical
 * absoluto, Open Graph, Twitter large image, autodescubrimiento del feed X y
 * robots con vista previa grande para Discover/Google News.
 */
export function buildPageMetadata({
  title,
  description,
  path,
  absoluteTitle = false,
  image,
  type = "website",
  publishedTime,
  modifiedTime,
  authors,
  section,
  tags,
  noIndex = false,
  noFollow = false,
}: BuildPageMetadataInput): Metadata {
  const canonical = absoluteUrl(path);
  const socialTitle = socialTitleFor(title, absoluteTitle);
  const ogImage = resolveOgImage(image);
  const sharedOpenGraph = {
    siteName: SITE_NAME,
    locale: SITE_LOCALE,
    title: socialTitle,
    description,
    url: canonical,
    images: [ogImage],
  };

  const openGraph: Metadata["openGraph"] =
    type === "article"
      ? {
          type: "article",
          ...sharedOpenGraph,
          ...(publishedTime ? { publishedTime } : {}),
          ...(modifiedTime ? { modifiedTime } : {}),
          ...(authors && authors.length > 0 ? { authors } : {}),
          ...(section ? { section } : {}),
          ...(tags && tags.length > 0 ? { tags } : {}),
        }
      : {
          type: "website",
          ...sharedOpenGraph,
        };

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: {
      canonical,
      types: {
        [RSS_ALTERNATE_TYPE]: [
          { url: absoluteUrl("/rss-x.xml"), title: RSS_ALTERNATE_TITLE },
        ],
      },
    },
    openGraph,
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [ogImage],
    },
    robots: {
      index: !noIndex,
      follow: !noFollow,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  };
}

export function buildHomeMetadata(): Metadata {
  return buildPageMetadata({
    title: "CELIAD | Noticias de Argentina y el mundo",
    description: SITE_DESCRIPTION,
    path: "/",
    absoluteTitle: true,
    image: {
      url: DEFAULT_OG_IMAGE_PATH,
      alt: DEFAULT_OG_IMAGE_ALT,
      width: DEFAULT_OG_IMAGE_WIDTH,
      height: DEFAULT_OG_IMAGE_HEIGHT,
    },
  });
}

export function buildArticleMetadata(article: NewsArticle): Metadata {
  const description = article.excerpt?.trim() || article.title;
  const hasRealImage = isRealNewsImage(article.image);
  const publishedTime =
    toArgentinaIso(article.publishedAt) || article.publishedAt;
  const modifiedTime =
    toArgentinaIso(article.updatedAt || article.publishedAt) ||
    article.updatedAt ||
    article.publishedAt;

  return buildPageMetadata({
    title: article.title,
    description,
    path: `/noticias/${article.slug}`,
    type: "article",
    image: hasRealImage ? { url: article.image, alt: article.title } : undefined,
    publishedTime,
    modifiedTime,
    authors: [article.author],
    section: article.opinion ? "Opinión" : article.category,
    tags: [article.category],
  });
}

function organizationReference(siteUrl: string) {
  return { "@id": `${siteUrl}/#organization` };
}

export function buildSiteJsonLd() {
  const siteUrl = getSiteUrl();
  const logoUrl = absoluteUrl(LOGO_PATH);
  const ogImageUrl = absoluteUrl(DEFAULT_OG_IMAGE_PATH);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "NewsMediaOrganization",
        "@id": `${siteUrl}/#organization`,
        name: SITE_NAME,
        alternateName: "Celiad",
        url: siteUrl,
        description: SITE_DESCRIPTION,
        logo: {
          "@type": "ImageObject",
          "@id": `${siteUrl}/#logo`,
          url: logoUrl,
          contentUrl: logoUrl,
          width: LOGO_WIDTH,
          height: LOGO_HEIGHT,
          caption: SITE_NAME,
        },
        image: ogImageUrl,
        sameAs: [SOCIAL_LINKS.x, SOCIAL_LINKS.instagram],
        publishingPrinciples: absoluteUrl("/quienes-somos"),
        ethicsPolicy: absoluteUrl("/quienes-somos"),
        masthead: absoluteUrl("/equipo"),
        foundingLocation: {
          "@type": "Place",
          name: "Buenos Aires, Argentina",
        },
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "Redacción",
          url: absoluteUrl("/contacto"),
          email: "redaccion@celiad.online",
          availableLanguage: ["es"],
        },
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: siteUrl,
        name: SITE_NAME,
        description: SITE_DESCRIPTION,
        inLanguage: "es-AR",
        publisher: organizationReference(siteUrl),
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${absoluteUrl("/buscar")}?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };
}

export function buildNewsArticleJsonLd(article: NewsArticle) {
  const siteUrl = getSiteUrl();
  const articleUrl = absoluteUrl(`/noticias/${article.slug}`);
  const hasRealImage = isRealNewsImage(article.image);
  const imageUrl = hasRealImage
    ? toAbsoluteUrl(article.image)
    : absoluteUrl(DEFAULT_OG_IMAGE_PATH);
  const datePublished =
    toArgentinaIso(article.publishedAt) || article.publishedAt;
  const dateModified =
    toArgentinaIso(article.updatedAt || article.publishedAt) ||
    article.updatedAt ||
    article.publishedAt;
  const author = /^redacci[oó]n/i.test(article.author)
    ? { "@type": "Organization", name: article.author }
    : { "@type": "Person", name: article.author };
  const logoUrl = absoluteUrl(LOGO_PATH);

  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    "@id": `${articleUrl}#article`,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": articleUrl,
    },
    url: articleUrl,
    headline: article.title.slice(0, 110),
    description: article.excerpt?.trim() || article.title,
    inLanguage: "es-AR",
    articleSection: article.opinion ? "Opinión" : article.category,
    ...(article.volanta ? { alternativeHeadline: article.volanta } : {}),
    image: {
      "@type": "ImageObject",
      url: imageUrl,
      caption: article.title,
      ...(hasRealImage
        ? {}
        : {
            width: DEFAULT_OG_IMAGE_WIDTH,
            height: DEFAULT_OG_IMAGE_HEIGHT,
          }),
    },
    datePublished,
    dateModified,
    author,
    publisher: {
      "@type": "NewsMediaOrganization",
      "@id": `${siteUrl}/#organization`,
      name: SITE_NAME,
      url: siteUrl,
      description: SITE_DESCRIPTION,
      logo: {
        "@type": "ImageObject",
        url: logoUrl,
        width: LOGO_WIDTH,
        height: LOGO_HEIGHT,
      },
    },
    isAccessibleForFree: true,
    isPartOf: { "@id": `${siteUrl}/#website` },
  };
}
