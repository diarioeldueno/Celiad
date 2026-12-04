import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { NewsBody } from "@/components/news-body";
import { NewsCard } from "@/components/news-card";
import { NewsImage } from "@/components/news-image";
import { NewsletterForm } from "@/components/newsletter-form";
import { ShareBar } from "@/components/share-bar";
import { getCategoryHref } from "@/lib/categories";
import {
  formatArticleDate,
  getInitials,
  getReadingMinutes,
} from "@/lib/format";
import { getPublicNews, isBreakingActive } from "@/lib/news";
import { sourceDisplayTitle, sourceHost } from "@/lib/news-sources";
import type { NewsArticle } from "@/lib/news-types";
import { absoluteUrl } from "@/lib/site-url";

type ArticlePageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: ArticlePageProps): Promise<Metadata> {
  // La metadata depende del estado de publicación en disco. Forzamos lectura
  // en tiempo de request para que una nota oculta no conserve título ni
  // descripción en caché.
  await connection();

  const { slug } = await params;
  const article = (await getPublicNews()).find((item) => item.slug === slug);

  if (!article) {
    return {
      title: "Nota no encontrada",
      robots: { index: false, follow: false },
    };
  }

  const description = article.excerpt?.trim() || article.title;
  const image = article.image?.trim() || "/images/hero-congreso.jpg";
  const canonical = `/noticias/${article.slug}`;

  return {
    title: article.title,
    description,
    alternates: {
      canonical,
    },
    openGraph: {
      type: "article",
      locale: "es_AR",
      url: canonical,
      siteName: "Celiad",
      title: article.title,
      description,
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      authors: [article.author],
      section: article.category,
      tags: [article.category],
      images: [
        {
          url: image,
          alt: article.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description,
      images: [image],
    },
  };
}

function ArticleSkeleton() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <div className="h-4 w-36 animate-pulse rounded-sm bg-rule" />
      <div className="mt-6 h-6 w-24 animate-pulse rounded-sm bg-rule" />
      <div className="mt-4 h-12 w-full animate-pulse rounded-sm bg-rule" />
      <div className="mt-3 h-12 w-4/5 animate-pulse rounded-sm bg-rule" />
      <div className="mt-5 h-5 w-full animate-pulse rounded-sm bg-rule" />
      <div className="mt-2 h-5 w-2/3 animate-pulse rounded-sm bg-rule" />
      <div className="mt-6 aspect-[16/9] animate-pulse bg-rule" />
      <div className="mt-8 space-y-3">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="h-5 w-full animate-pulse rounded-sm bg-rule" />
        ))}
      </div>
    </div>
  );
}

function buildRelated(articles: NewsArticle[], article: NewsArticle) {
  const sameCategory = articles.filter(
    (item) => item.id !== article.id && item.category === article.category,
  );
  const otherNews = articles.filter(
    (item) => item.id !== article.id && item.category !== article.category,
  );

  return [...sameCategory, ...otherNews].slice(0, 3);
}

async function ArticleContent({ params }: ArticlePageProps) {
  const { slug } = await params;

  await connection();

  const articles = await getPublicNews();
  const article = articles.find((item) => item.slug === slug);

  if (!article) notFound();

  const sectionHref = article.opinion
    ? "/opinion"
    : getCategoryHref(article.category);
  const sectionLabel = article.opinion ? "Opinión" : article.category;
  const relatedPool = articles.filter(
    (item) => item.opinion === article.opinion,
  );
  const related = buildRelated(relatedPool, article);
  const relatedTitle = article.opinion
    ? "Otras columnas"
    : "Notas relacionadas";
  const relatedHref = article.opinion ? "/opinion" : "/noticias";
  const relatedLinkLabel = article.opinion ? "Ver todas las columnas" : "Ver todas";

  return (
    <>
      <div className="mx-auto w-full max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <nav aria-label="Ubicación" className="text-[10px] text-zinc-500">
          <ol className="flex flex-wrap items-center gap-2 uppercase tracking-[0.14em]">
            <li>
              <Link href="/" className="transition-colors hover:text-brand">
                Portada
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link
                href={sectionHref}
                className="transition-colors hover:text-brand"
              >
                {sectionLabel}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li className="max-w-[16rem] truncate font-semibold text-ink sm:max-w-md">
              {article.title}
            </li>
          </ol>
        </nav>
      </div>

      <article className="mx-auto w-full max-w-3xl px-4 pt-7 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={sectionHref}
            className="bg-brand px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-brand-dark"
          >
            {sectionLabel}
          </Link>
          {article.opinion && (
            <span className="border border-navy/25 bg-navy/5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-navy">
              {article.category}
            </span>
          )}
          {isBreakingActive(article) && (
            <span className="inline-flex items-center gap-1.5 bg-navy px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white">
              <span
                aria-hidden="true"
                className="relative flex h-1.5 w-1.5"
              >
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-brand" />
              </span>
              Último momento
            </span>
          )}
          {article.featured && (
            <span className="border border-rule px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
              Nota principal
            </span>
          )}
          {article.sectionFeatured && (
            <span className="border border-brand/30 bg-brand/5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-brand">
              Principal de {article.category}
            </span>
          )}
        </div>

        {article.volanta && (
          <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.2em] text-brand">
            {article.volanta}
          </p>
        )}

        <h1
          className={`${
            article.volanta ? "mt-2" : "mt-4"
          } font-serif text-4xl font-bold leading-[1.06] tracking-[-0.025em] text-ink sm:text-5xl`}
        >
          {article.title}
        </h1>

        <p className="mt-4 text-lg leading-relaxed text-zinc-600 sm:text-xl">
          {article.excerpt}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 border-y border-rule py-3 text-[11px] text-zinc-500">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy text-[9px] font-bold tracking-wider text-white">
            {getInitials(article.author)}
          </span>
          <span className="font-semibold text-ink">{article.author}</span>
          <span aria-hidden="true" className="h-1 w-1 rounded-full bg-zinc-300" />
          <time dateTime={article.publishedAt}>
            {formatArticleDate(article.publishedAt)}
          </time>
          <span aria-hidden="true" className="hidden h-1 w-1 rounded-full bg-zinc-300 sm:block" />
          <span>Lectura: {getReadingMinutes(article.body)} min</span>
        </div>

        <div className="mt-4">
          <ShareBar
            url={absoluteUrl(`/noticias/${article.slug}`)}
            title={article.title}
          />
        </div>

        <figure className="mt-6">
          <div className="relative aspect-[16/9] overflow-hidden bg-zinc-200">
            <NewsImage
              src={article.image}
              alt={article.title}
              preload
              sizes="(min-width: 1024px) 768px, 100vw"
              className="object-cover"
            />
          </div>
          <figcaption className="mt-2 flex flex-col gap-1 text-[11px] leading-relaxed text-zinc-500 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
            <span>Imagen ilustrativa de la nota.</span>
            <span className="shrink-0 uppercase tracking-[0.12em]">
              Foto: Celiad
            </span>
          </figcaption>
        </figure>

        <div className="mt-8">
          <NewsBody body={article.body} />
        </div>

        {article.sources.length > 0 && (
          <section
            aria-labelledby="fuentes-nota"
            className="mt-9 border-t-2 border-ink pt-5"
          >
            <h2
              id="fuentes-nota"
              className="font-serif text-xl font-bold tracking-tight text-ink"
            >
              Fuentes
            </h2>
            <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
              Enlaces consultados para esta nota.
            </p>
            <ul className="mt-4 space-y-3">
              {article.sources.map((source) => (
                <li
                  key={source.url}
                  className="border-l-2 border-brand pl-3"
                >
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-words text-sm font-semibold leading-relaxed text-ink underline decoration-rule underline-offset-4 transition-colors hover:text-brand hover:decoration-brand"
                  >
                    {sourceDisplayTitle(source)}
                  </a>
                  <p className="mt-0.5 break-all text-[11px] text-zinc-500">
                    {sourceHost(source.url)}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-10 border-t-2 border-ink pt-5">
          <div className="flex items-start gap-4">
            <span
              aria-hidden="true"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold tracking-wider text-white"
            >
              {getInitials(article.author)}
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
                Publicado por
              </p>
              <p className="mt-1 font-serif text-xl font-bold">
                {article.author}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-zinc-600">
                {article.opinion
                  ? `Esta columna forma parte de la sección de Opinión de Celiad. Se actualizó por última vez el ${formatArticleDate(article.updatedAt)}.`
                  : `Redacción Celiad. Esta nota se actualizó por última vez el ${formatArticleDate(article.updatedAt)}.`}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-rule pt-5">
          <Link
            href={sectionHref}
            className="group inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:text-brand"
          >
            <span
              aria-hidden="true"
              className="transition-transform group-hover:-translate-x-0.5"
            >
              ←
            </span>
            {article.opinion ? "Más de Opinión" : `Más de ${article.category}`}
          </Link>
          <Link
            href="/noticias"
            className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500 transition-colors hover:text-brand"
          >
            Todas las noticias
          </Link>
        </div>

        <aside className="mt-10 border border-rule bg-sand/70 p-5 sm:p-6">
          <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-brand">
            Newsletter de Celiad
          </p>
          <h2 className="mt-1 font-serif text-2xl font-bold tracking-tight text-ink">
            Lo más importante, todas las mañanas
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600">
            Recibí un resumen con las noticias que marcan la agenda, directo en
            tu correo.
          </p>
          <div className="mt-4">
            <NewsletterForm
              idPrefix={`nota-${article.id}`}
              source={`nota:${article.category}`}
              tone="light"
            />
          </div>
        </aside>
      </article>

      {related.length > 0 && (
        <section
          aria-labelledby="relacionadas"
          className="mx-auto mt-16 w-full max-w-7xl border-t-2 border-ink px-4 pt-5 sm:px-6 lg:px-8"
        >
          <div className="mb-8 flex items-end justify-between gap-6">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-brand">
                Seguí leyendo
              </p>
              <h2
                id="relacionadas"
                className="mt-1 font-serif text-3xl font-bold tracking-tight sm:text-4xl"
              >
                {relatedTitle}
              </h2>
            </div>
            <Link
              href={relatedHref}
              className="group hidden shrink-0 items-center gap-2 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:text-brand sm:inline-flex"
            >
              {relatedLinkLabel}
              <span
                aria-hidden="true"
                className="transition-transform group-hover:translate-x-0.5"
              >
                →
              </span>
            </Link>
          </div>
          <div className="grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <NewsCard key={item.id} article={item} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

export default function ArticlePage({ params }: ArticlePageProps) {
  return (
    <Suspense fallback={<ArticleSkeleton />}>
      <ArticleContent params={params} />
    </Suspense>
  );
}
