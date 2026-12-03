import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { InlineMarkup } from "@/components/news-body";
import { NewsImage } from "@/components/news-image";
import { PrintButton } from "@/components/print-button";
import {
  formatArticleDate,
  formatLongDate,
  getReadingTime,
} from "@/lib/format";
import { getArticleParagraphs } from "@/lib/news-content";
import { getPublicNewsArticles, isBreakingActive } from "@/lib/news";

export const metadata: Metadata = {
  title: "Edición impresa",
  description:
    "La portada de Celiad en formato de edición impresa, lista para leer o imprimir.",
};

function EditionSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <div className="h-28 w-full animate-pulse bg-rule" />
      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="h-12 w-full animate-pulse rounded-sm bg-rule" />
          <div className="h-12 w-3/4 animate-pulse rounded-sm bg-rule" />
          <div className="h-5 w-full animate-pulse rounded-sm bg-rule" />
        </div>
        <div className="aspect-[16/10] animate-pulse bg-rule" />
      </div>
    </div>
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

  const rest = news
    .filter((article) => article.id !== main.id)
    .slice(0, 8);
  const mainParagraphs = getArticleParagraphs(main.body).slice(0, 2);

  return (
    <div className="print-edition mx-auto w-full max-w-6xl px-4 py-7 sm:px-6">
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
          <span className="hidden text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400 sm:inline">
            Generada con las noticias públicas más recientes
          </span>
          <PrintButton />
        </div>
      </div>

      <header className="mt-6 border-y-4 border-ink py-5 text-center">
        <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-brand">
          Edición impresa
        </p>
        <p className="mt-1 font-serif text-6xl font-black leading-none tracking-[-0.06em] text-ink sm:text-7xl">
          CELIAD<span className="text-brand">.</span>
        </p>
        <div className="mt-3 flex flex-col items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500 sm:flex-row sm:gap-4">
          <span>Buenos Aires, Argentina</span>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <time dateTime={main.publishedAt}>
            {formatLongDate(main.publishedAt)}
          </time>
        </div>
      </header>

      <article className="grid gap-8 border-b-2 border-ink py-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="bg-brand px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white">
              {main.category}
            </span>
            {isBreakingActive(main) && (
              <span className="bg-navy px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white">
                Último momento
              </span>
            )}
          </div>

          <h1 className="mt-4 font-serif text-4xl font-bold leading-[1.02] tracking-[-0.03em] text-ink sm:text-5xl">
            <Link
              href={`/noticias/${main.slug}`}
              className="transition-colors hover:text-brand"
            >
              {main.title}
            </Link>
          </h1>

          <p className="mt-4 text-lg leading-relaxed text-zinc-600">
            {main.excerpt}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-rule py-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-500">
            <span className="text-ink">Por {main.author}</span>
            <span aria-hidden="true">·</span>
            <time dateTime={main.publishedAt}>
              {formatArticleDate(main.publishedAt)}
            </time>
            <span aria-hidden="true">·</span>
            <span>{getReadingTime(main.body)}</span>
          </div>

          <div className="mt-5 space-y-4">
            {mainParagraphs.map((paragraph, index) => (
              <p
                key={`${main.id}-${index}`}
                className={
                  index === 0
                    ? "text-base leading-7 text-zinc-800 first-letter:float-left first-letter:mr-2 first-letter:font-serif first-letter:text-5xl first-letter:font-bold first-letter:leading-[0.8] first-letter:text-brand"
                    : "text-sm leading-7 text-zinc-700"
                }
              >
                <InlineMarkup text={paragraph} />
              </p>
            ))}
          </div>        </div>

        <figure className="print-break-inside-avoid">
          <Link
            href={`/noticias/${main.slug}`}
            className="relative block aspect-[4/3] overflow-hidden bg-zinc-200"
          >
            <NewsImage
              src={main.image}
              alt={main.title}
              preload
              sizes="(min-width: 1024px) 480px, 100vw"
              className="object-cover"
            />
          </Link>
          <figcaption className="mt-2 flex items-start justify-between gap-4 text-[10px] leading-relaxed text-zinc-500">
            <span>Imagen ilustrativa de la edición.</span>
            <span className="shrink-0 uppercase tracking-[0.12em]">
              Foto: Celiad
            </span>
          </figcaption>
        </figure>
      </article>

      {rest.length > 0 && (
        <section aria-labelledby="mas-en-la-edicion" className="pt-6">
          <div className="flex items-baseline justify-between gap-4 border-b border-ink pb-2">
            <h2
              id="mas-en-la-edicion"
              className="font-serif text-2xl font-bold tracking-tight"
            >
              Más en esta edición
            </h2>
            <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-400">
              {rest.length} {rest.length === 1 ? "nota" : "notas"}
            </span>
          </div>

          <div className="mt-6 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((article) => (
              <article
                key={article.id}
                className="print-break-inside-avoid border-t border-rule pt-4"
              >
                <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-brand">
                  {article.category}
                </p>
                <h3 className="mt-1.5 font-serif text-xl font-bold leading-tight tracking-[-0.01em]">
                  <Link
                    href={`/noticias/${article.slug}`}
                    className="transition-colors hover:text-brand"
                  >
                    {article.title}
                  </Link>
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                  {article.excerpt}
                </p>
                <p className="mt-3 text-[9px] font-semibold uppercase tracking-[0.1em] text-zinc-400">
                  Por {article.author} · {formatArticleDate(article.publishedAt)}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      <div className="mt-8 border-t-2 border-ink pt-3 text-center text-[9px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
        Celiad · Periodismo para leer el país · Edición generada el{" "}
        {formatLongDate(new Date())}
      </div>

      <p className="print-hidden mt-5 text-center text-[11px] leading-relaxed text-zinc-400">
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
