import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { CeliadWordmark } from "@/components/celiad-wordmark";
import { InlineMarkup } from "@/components/inline-markup";
import { NewsImage } from "@/components/news-image";
import { PrintButton } from "@/components/print-button";
import {
  formatArticleDate,
  formatLongDate,
  formatShortDate,
  getReadingMinutes,
  toArgentinaIso,
} from "@/lib/format";
import { getArticleParagraphs } from "@/lib/news-content";
import { getPublicNewsArticles, isBreakingActive } from "@/lib/news";
import { buildPageMetadata } from "@/lib/seo";
import { getSiteHost } from "@/lib/site-url";

export const metadata: Metadata = buildPageMetadata({
  title: "Edición impresa",
  description:
    "La portada de Celiad en formato de diario de papel, lista para leer o imprimir.",
  path: "/edicion-impresa",
});

const EDITION_BASE = new Date("2024-01-01T00:00:00-03:00");
const COVER_PRICE = "$ 1.500";

function getEditionNumber(date: Date) {
  const days = Math.floor(
    (date.getTime() - EDITION_BASE.getTime()) / (24 * 60 * 60 * 1000),
  );
  return Math.max(1, days + 1);
}

function EditionSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <div className="h-32 w-full animate-pulse bg-rule" />
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="h-5 w-24 animate-pulse rounded-sm bg-rule" />
          <div className="h-14 w-full animate-pulse rounded-sm bg-rule" />
          <div className="h-14 w-4/5 animate-pulse rounded-sm bg-rule" />
          <div className="h-5 w-full animate-pulse rounded-sm bg-rule" />
          <div className="h-5 w-2/3 animate-pulse rounded-sm bg-rule" />
        </div>
        <div className="aspect-[4/3] animate-pulse bg-rule lg:col-span-5" />
      </div>
    </div>
  );
}

function ArticleLink({
  slug,
  children,
  className = "",
}: {
  slug: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={`/noticias/${slug}`}
      className={`transition-colors hover:text-brand ${className}`}
    >
      {children}
    </Link>
  );
}

async function PrintEditionContent() {
  await connection();

  const news = await getPublicNewsArticles();
  const main = news.find((article) => article.featured) ?? news[0] ?? null;

  if (!main) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-20 text-center sm:px-6">
        <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-brand">
          Edición impresa
        </p>
        <h1 className="mt-2 font-serif text-4xl font-bold tracking-tight">
          Todavía no hay una edición para imprimir
        </h1>
        <p className="mt-4 text-base leading-relaxed text-zinc-600">
          Cuando se publique la primera noticia visible, la portada de la
          edición impresa se va a generar automáticamente.
        </p>
        <Link
          href="/noticias"
          className="mt-8 inline-flex border border-ink px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:border-brand hover:text-brand"
        >
          Ver todas las noticias
        </Link>
      </div>
    );
  }

  const now = new Date();
  const editionNumber = new Intl.NumberFormat("es-AR").format(
    getEditionNumber(now),
  );
  const year = new Intl.DateTimeFormat("es-AR", {
    year: "numeric",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(now);
  const rest = news.filter((article) => article.id !== main.id);
  const secondary = rest[0] ?? null;
  const briefs = rest.slice(1, 5);
  const bottom = rest.slice(5, 8);
  const mainParagraphs = getArticleParagraphs(main.body).slice(0, 3);
  const volanta = main.volanta?.trim() || main.category;
  const siteHost = getSiteHost();

  return (
    <div className="print-edition mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      <div className="print-hidden flex flex-wrap items-center justify-between gap-4 border-b border-rule pb-4">
        <Link
          href="/"
          className="group inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:text-brand"
        >
          <span
            aria-hidden="true"
            className="transition-transform group-hover:-translate-x-0.5"
          >
            ←
          </span>
          Volver a la portada
        </Link>
        <div className="flex items-center gap-3">
          <span className="hidden text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500 sm:inline">
            Tapa generada con las noticias públicas más recientes
          </span>
          <PrintButton />
        </div>
      </div>

      <header className="mt-5">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-ink pb-2 text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-600">
          <span>
            Año {year} · Edición N.º {editionNumber}
          </span>
          <time dateTime={toArgentinaIso(now)} className="order-last w-full text-center sm:order-none sm:w-auto">
            {formatLongDate(now)}
          </time>
          <span>Precio de tapa {COVER_PRICE}</span>
        </div>

        <div className="border-b-4 border-ink py-3 text-center">
          <p className="text-[9px] font-bold uppercase tracking-[0.32em] text-brand">
            Diario de actualidad · Buenos Aires, Argentina
          </p>
          <div className="mt-1 flex justify-center">
            <CeliadWordmark className="text-[4.5rem] sm:text-[5.75rem]" />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-ink py-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-500">
          <span className="text-brand">{main.category}</span>
          <span>Edición de hoy</span>
          <span>{siteHost}</span>
        </div>
      </header>

      <section
        aria-label="Tapa de la edición"
        className="grid border-b-2 border-ink lg:grid-cols-12"
      >
        <article className="py-7 lg:col-span-7 lg:border-r lg:border-ink/25 lg:pr-7">
          <p className="border-l-4 border-brand pl-2 text-[10px] font-bold uppercase tracking-[0.18em] text-brand">
            {volanta}
          </p>

          <h1 className="mt-3 font-serif text-4xl font-bold leading-[1.02] tracking-[-0.03em] text-ink sm:text-5xl lg:text-[3.35rem]">
            <ArticleLink slug={main.slug}>{main.title}</ArticleLink>
          </h1>

          <p className="mt-4 border-y border-ink/20 py-3 font-serif text-lg leading-snug text-zinc-700 sm:text-xl">
            {main.excerpt}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-500">
            <span className="text-ink">Por {main.author}</span>
            <span aria-hidden="true">·</span>
            <time dateTime={toArgentinaIso(main.publishedAt)}>
              {formatArticleDate(main.publishedAt)}
            </time>
            <span aria-hidden="true">·</span>
            <span>Lectura: {getReadingMinutes(main.body)} min</span>
            {isBreakingActive(main) && (
              <span className="bg-navy px-2 py-0.5 text-white">
                Último momento
              </span>
            )}
          </div>

          <div className="mt-5 space-y-4">
            {mainParagraphs.length > 0 ? (
              mainParagraphs.map((paragraph, index) => (
                <p
                  key={`${main.id}-${index}`}
                  className={
                    index === 0
                      ? "text-base leading-7 text-zinc-800 first-letter:float-left first-letter:mr-2 first-letter:mt-1 first-letter:font-serif first-letter:text-5xl first-letter:font-bold first-letter:leading-[0.8] first-letter:text-brand"
                      : "text-sm leading-7 text-zinc-700"
                  }
                >
                  <InlineMarkup text={paragraph} />
                </p>
              ))
            ) : (
              <p className="text-sm leading-7 text-zinc-700">{main.excerpt}</p>
            )}
          </div>

          <p className="mt-5 text-right text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-500">
            <ArticleLink slug={main.slug}>La nota completa, en {siteHost} →</ArticleLink>
          </p>
        </article>

        <div className="py-7 lg:col-span-5 lg:pl-7">
          <figure className="print-break-inside-avoid">
            <Link
              href={`/noticias/${main.slug}`}
              className="relative block aspect-[4/3] overflow-hidden bg-zinc-200"
            >
              <NewsImage
                src={main.image}
                alt={`Imagen de la nota: ${main.title}`}
                preload
                sizes="(min-width: 1024px) 420px, 100vw"
                className="object-cover"
              />
            </Link>
            <figcaption className="mt-2 flex flex-col gap-1 border-b border-ink/20 pb-3 text-[10px] leading-relaxed text-zinc-500 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
              <span>{main.volanta || "Imagen ilustrativa de la nota."}</span>
              <span className="shrink-0 uppercase tracking-[0.12em]">
                Foto: Celiad
              </span>
            </figcaption>
          </figure>

          {secondary && (
            <article className="mt-5 border-b border-ink/20 pb-5">
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-brand">
                Segunda lectura
              </p>
              <h2 className="mt-1 font-serif text-2xl font-bold leading-tight tracking-[-0.01em] text-ink">
                <ArticleLink slug={secondary.slug}>{secondary.title}</ArticleLink>
              </h2>
              <p className="mt-2 line-clamp-4 text-sm leading-relaxed text-zinc-600">
                {secondary.excerpt}
              </p>
              <p className="mt-2 text-[9px] font-semibold uppercase tracking-[0.1em] text-zinc-500">
                Por {secondary.author} · {formatShortDate(secondary.publishedAt)}
              </p>
            </article>
          )}

          {briefs.length > 0 && (
            <section aria-labelledby="sumario-edicion" className="mt-5">
              <div className="flex items-baseline justify-between gap-3 border-b-2 border-ink pb-1">
                <h2
                  id="sumario-edicion"
                  className="font-serif text-lg font-bold uppercase tracking-[0.08em] text-ink"
                >
                  Sumario
                </h2>
                <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-500">
                  En esta edición
                </span>
              </div>
              <ul className="divide-y divide-rule">
                {briefs.map((article, index) => (
                  <li key={article.id} className="flex gap-3 py-2.5">
                    <span className="font-serif text-lg font-bold leading-none text-brand">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-serif text-base font-bold leading-snug text-ink">
                        <ArticleLink slug={article.slug}>{article.title}</ArticleLink>
                      </h3>
                      <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-zinc-500">
                        {article.category}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </section>

      {bottom.length > 0 && (
        <section aria-labelledby="otras-notas-edicion" className="py-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3 border-b-2 border-ink pb-2">
            <h2
              id="otras-notas-edicion"
              className="font-serif text-2xl font-bold tracking-tight text-ink"
            >
              Otras notas de la edición
            </h2>
            <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-500">
              {bottom.length} {bottom.length === 1 ? "nota" : "notas"}
            </span>
          </div>

          <div className="grid gap-0 sm:grid-cols-2 lg:grid-cols-3">
            {bottom.map((article, index) => (
              <article
                key={article.id}
                className={`print-break-inside-avoid border-t border-ink/20 py-4 ${
                  index > 0
                    ? "sm:border-l sm:border-ink/20 sm:pl-5"
                    : ""
                }`}
              >
                <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-brand">
                  {article.volanta || article.category}
                </p>
                <h3 className="mt-1 font-serif text-xl font-bold leading-tight tracking-[-0.01em] text-ink">
                  <ArticleLink slug={article.slug}>{article.title}</ArticleLink>
                </h3>
                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-zinc-600">
                  {article.excerpt}
                </p>
                <p className="mt-3 text-[9px] font-semibold uppercase tracking-[0.1em] text-zinc-500">
                  Por {article.author} · {formatShortDate(article.publishedAt)}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      <footer className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t-2 border-ink pt-2 text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-500">
        <span>Celiad · Edición impresa</span>
        <span>Periodismo para leer el país</span>
        <span>Precio de tapa {COVER_PRICE}</span>
      </footer>

      <p className="print-hidden mt-5 text-center text-[11px] leading-relaxed text-zinc-500">
        Esta portada se arma automáticamente con las notas visibles más
        recientes. Usá “Imprimir edición” para guardarla en PDF o llevarla al
        papel.
      </p>
    </div>
  );
}

export default function PrintEditionPage() {
  return (
    <Suspense fallback={<EditionSkeleton />}>
      <PrintEditionContent />
    </Suspense>
  );
}
