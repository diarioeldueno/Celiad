import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { NewsImage } from "@/components/news-image";
import {
  formatShortDate,
  getInitials,
  getReadingTime,
  toArgentinaIso,
} from "@/lib/format";
import { getOpinionNews } from "@/lib/news";
import type { NewsArticle } from "@/lib/news-types";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Opinión",
  description:
    "Columnas, análisis y firmas de la casa. La mirada de los columnistas de Celiad sobre la política, la economía y la sociedad.",
  path: "/opinion",
});

function OpinionSkeleton() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="h-14 w-72 animate-pulse rounded-sm bg-rule" />
      <div className="mt-10 grid gap-8 border-b border-rule pb-10 md:grid-cols-2">
        <div className="space-y-4">
          <div className="h-4 w-28 animate-pulse rounded-sm bg-rule" />
          <div className="h-12 w-full animate-pulse rounded-sm bg-rule" />
          <div className="h-12 w-4/5 animate-pulse rounded-sm bg-rule" />
          <div className="h-5 w-full animate-pulse rounded-sm bg-rule" />
        </div>
        <div className="aspect-[16/10] animate-pulse bg-rule" />
      </div>
      <div className="mt-10 grid gap-8 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index}>
            <div className="h-4 w-24 animate-pulse rounded-sm bg-rule" />
            <div className="mt-3 h-9 w-full animate-pulse rounded-sm bg-rule" />
            <div className="mt-2 h-9 w-3/4 animate-pulse rounded-sm bg-rule" />
            <div className="mt-4 h-16 w-full animate-pulse rounded-sm bg-rule" />
          </div>
        ))}
      </div>
    </div>
  );
}

function AuthorLine({ article }: { article: NewsArticle }) {
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy text-[10px] font-bold tracking-wider text-white"
      >
        {getInitials(article.author)}
      </span>
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink">
          {article.author}
        </p>
        <p className="mt-0.5 text-[11px] text-zinc-500">
          Columnista de {article.category}
        </p>
      </div>
    </div>
  );
}

function OpinionContent() {
  return (
    <Suspense fallback={<OpinionSkeleton />}>
      <OpinionList />
    </Suspense>
  );
}

async function OpinionList() {
  await connection();

  const opinions = await getOpinionNews();
  const [lead, ...rest] = opinions;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
      <header className="border-b-2 border-ink pb-6">
        <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-brand">
          Las firmas de la casa
        </p>
        <div className="mt-1 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-serif text-4xl font-bold tracking-[-0.02em] sm:text-5xl">
              Opinión
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-600 sm:text-base">
              Análisis, columnas y miradas en profundidad para ir más allá de la
              noticia. Las firmas de Celiad sobre la política, la economía, la
              cultura y la vida en común.
            </p>
          </div>
          <p className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
            {opinions.length}{" "}
            {opinions.length === 1 ? "columna publicada" : "columnas publicadas"}
          </p>
        </div>
      </header>

      {lead ? (
        <>
          <article className="grid gap-8 border-b-2 border-rule py-9 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="bg-navy px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white">
                  Opinión
                </span>
                <span className="border border-rule px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
                  {lead.category}
                </span>
              </div>

              <h2 className="mt-4 font-serif text-3xl font-bold leading-[1.08] tracking-[-0.02em] text-ink sm:text-4xl">
                <Link
                  href={`/noticias/${lead.slug}`}
                  className="transition-colors hover:text-brand"
                >
                  {lead.title}
                </Link>
              </h2>

              <p className="mt-4 text-base leading-relaxed text-zinc-600">
                {lead.excerpt}
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-rule pt-4">
                <AuthorLine article={lead} />
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
                  <time dateTime={toArgentinaIso(lead.publishedAt)}>
                    {formatShortDate(lead.publishedAt)}
                  </time>
                  <span aria-hidden="true"> · </span>
                  {getReadingTime(lead.body)}
                </p>
              </div>
            </div>

            <figure>
              <Link
                href={`/noticias/${lead.slug}`}
                className="group relative block aspect-[16/10] overflow-hidden bg-zinc-200"
              >
                <NewsImage
                  src={lead.image}
                  alt={`Imagen de la columna: ${lead.title}`}
                  preload
                  sizes="(min-width: 1024px) 480px, 100vw"
                  className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
                <span className="absolute left-0 top-0 bg-white/95 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-brand">
                  La columna de hoy
                </span>
              </Link>
              <figcaption className="mt-2 text-[11px] leading-relaxed text-zinc-500">
                Imagen ilustrativa de la columna.
              </figcaption>
            </figure>
          </article>

          {rest.length > 0 && (
            <section aria-labelledby="todas-las-columnas" className="mt-10">
              <div className="flex items-end justify-between gap-6 border-b border-rule pb-4">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-brand">
                    Seguí leyendo
                  </p>
                  <h2
                    id="todas-las-columnas"
                    className="mt-1 font-serif text-3xl font-bold tracking-tight"
                  >
                    Más opinión
                  </h2>
                </div>
                <Link
                  href="/noticias"
                  className="group hidden shrink-0 items-center gap-2 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:text-brand sm:inline-flex"
                >
                  Ir a las noticias
                  <span
                    aria-hidden="true"
                    className="transition-transform group-hover:translate-x-0.5"
                  >
                    →
                  </span>
                </Link>
              </div>

              <div className="mt-8 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((article) => (
                  <article
                    key={article.id}
                    className="flex h-full flex-col border-t-2 border-navy/20 pt-5"
                  >
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[9px] font-bold uppercase tracking-[0.12em]">
                      <span className="text-brand">Opinión</span>
                      <span aria-hidden="true" className="text-zinc-300">
                        ·
                      </span>
                      <span className="text-zinc-500">{article.category}</span>
                    </div>
                    <h3 className="mt-2 font-serif text-2xl font-bold leading-[1.15] tracking-[-0.01em]">
                      <Link
                        href={`/noticias/${article.slug}`}
                        className="transition-colors hover:text-brand"
                      >
                        {article.title}
                      </Link>
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-zinc-600">
                      {article.excerpt}
                    </p>
                    <div className="mt-auto pt-5">
                      <AuthorLine article={article} />
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </>
      ) : (
        <div className="mt-10 border border-dashed border-rule bg-white px-6 py-16 text-center">
          <p className="font-serif text-2xl font-bold">
            Todavía no hay columnas publicadas
          </p>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-zinc-600">
            Cuando la redacción publique una columna de opinión, va a aparecer
            acá y en la portada.
          </p>
          <Link
            href="/noticias"
            className="mt-6 inline-flex border border-ink px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:border-brand hover:text-brand"
          >
            Ver todas las noticias
          </Link>
        </div>
      )}

      <div className="mt-10 border-t border-rule pt-5">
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
      </div>
    </div>
  );
}

export default function OpinionPage() {
  return <OpinionContent />;
}
