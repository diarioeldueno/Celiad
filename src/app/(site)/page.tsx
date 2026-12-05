import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { NewsCard } from "@/components/news-card";
import { NewsletterForm } from "@/components/newsletter-form";
import { NewsImage } from "@/components/news-image";
import { QuienJuegaHoy } from "@/components/quien-juega-hoy";
import { getCategoryHref } from "@/lib/categories";
import {
  formatArticleDate,
  formatShortDate,
  formatTime,
  getInitials,
  getReadingTime,
} from "@/lib/format";
import { getHomeNews, getOpinionNews, isBreakingActive } from "@/lib/news";

function LiveDot() {
  return (
    <span aria-hidden="true" className="relative flex h-1.5 w-1.5">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-75" />
      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-brand" />
    </span>
  );
}

function HomeSkeleton() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-8 sm:px-6 sm:pt-10 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-8">
          <div className="h-5 w-32 animate-pulse rounded-sm bg-rule" />
          <div className="mt-5 h-12 w-full animate-pulse rounded-sm bg-rule" />
          <div className="mt-3 h-12 w-4/5 animate-pulse rounded-sm bg-rule" />
          <div className="mt-5 h-5 w-full animate-pulse rounded-sm bg-rule" />
          <div className="mt-2 h-5 w-3/4 animate-pulse rounded-sm bg-rule" />
          <div className="mt-6 aspect-[16/9] animate-pulse bg-rule" />
        </div>
        <div className="lg:col-span-4">
          <div className="h-12 animate-pulse bg-rule" />
          <div className="mt-2 space-y-1">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="h-16 animate-pulse bg-white" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function EmptyHome() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-20 text-center sm:px-6">
      <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-brand">
        Redacción
      </p>
      <h1 className="mt-2 font-serif text-4xl font-bold tracking-tight">
        Todavía no hay noticias publicadas
      </h1>
      <p className="mt-4 text-base leading-relaxed text-zinc-600">
        Cuando se publique la primera nota va a aparecer acá, en la portada y en
        su sección.
      </p>
      <Link
        href="/admin/nueva"
        className="mt-8 inline-flex bg-brand px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-brand-dark"
      >
        Crear la primera noticia
      </Link>
    </div>
  );
}

async function HomeContent() {
  await connection();

  const { featured, breaking, secondary } = await getHomeNews();

  if (!featured) {
    return <EmptyHome />;
  }

  const featuredBreaking = isBreakingActive(featured);

  return (
    <>
      <div className="mx-auto w-full max-w-7xl px-4 pt-8 sm:px-6 sm:pt-10 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <article className="lg:col-span-8">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <Link
                href={getCategoryHref(featured.category)}
                className="bg-brand px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-brand-dark"
              >
                {featured.category}
              </Link>
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">
                {featuredBreaking ? "Último momento" : "Nota principal"}
              </span>
            </div>

            <h1
              id="nota-principal"
              className="mt-4 font-serif text-[2.35rem] font-bold leading-[1.04] tracking-[-0.025em] text-ink sm:text-5xl lg:text-[3.1rem] xl:text-[3.4rem]"
            >
              <Link
                href={`/noticias/${featured.slug}`}
                className="transition-colors duration-200 hover:text-brand"
              >
                {featured.title}
              </Link>
            </h1>

            <p className="mt-4 max-w-[62ch] text-base leading-relaxed text-zinc-600 sm:text-lg">
              {featured.excerpt}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-zinc-500">
              <span className="font-semibold text-ink">
                Por {featured.author}
              </span>
              <span
                aria-hidden="true"
                className="h-1 w-1 rounded-full bg-zinc-300"
              />
              <time dateTime={featured.publishedAt}>
                {formatArticleDate(featured.publishedAt)}
              </time>
              <span
                aria-hidden="true"
                className="hidden h-1 w-1 rounded-full bg-zinc-300 sm:block"
              />
              <span className="hidden sm:inline">
                {getReadingTime(featured.body)}
              </span>
            </div>

            <figure className="mt-6">
              <Link
                href={`/noticias/${featured.slug}`}
                className="group relative block aspect-[16/9] overflow-hidden bg-zinc-200"
              >
                <NewsImage
                  src={featured.image}
                  alt={featured.title}
                  preload
                  sizes="(min-width: 1280px) 820px, (min-width: 1024px) 66vw, 100vw"
                  className="object-cover transition-transform duration-700 group-hover:scale-[1.02]"
                />
                <span
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent"
                />
                <span className="absolute bottom-3 left-3 inline-flex items-center gap-2 bg-navy/90 px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-white backdrop-blur-sm">
                  {featuredBreaking ? <LiveDot /> : null}
                  {featuredBreaking ? "En desarrollo" : "En portada"}
                </span>
              </Link>
              <figcaption className="mt-2 flex flex-col gap-1 text-[11px] leading-relaxed text-zinc-500 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                <span>
                  {featured.category} · Imagen ilustrativa de la nota.
                </span>
                <span className="shrink-0 uppercase tracking-[0.12em]">
                  Foto: Celiad
                </span>
              </figcaption>
            </figure>
          </article>

          <aside
            aria-labelledby="ultimo-momento"
            className="flex scroll-mt-20 flex-col gap-6 lg:col-span-4"
          >
            <section className="border-t-4 border-brand bg-white shadow-[0_1px_2px_rgba(26,26,26,0.06)]">
              <div className="flex items-center justify-between gap-3 border-b border-rule px-5 py-3.5">
                <h2
                  id="ultimo-momento"
                  className="font-serif text-xl font-bold tracking-tight"
                >
                  Último momento
                </h2>
                <span className="inline-flex shrink-0 items-center gap-1.5 bg-brand/5 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-brand">
                  <LiveDot />
                  En vivo
                </span>
              </div>

              {breaking.length > 0 ? (
                <ol className="divide-y divide-rule/70">
                  {breaking.map((story) => (
                    <li key={story.id}>
                      <Link
                        href={`/noticias/${story.slug}`}
                        className="group flex gap-3.5 px-5 py-3.5 transition-colors hover:bg-paper"
                      >
                        <time
                          dateTime={story.publishedAt}
                          className="w-9 shrink-0 pt-0.5 text-[11px] font-bold tabular-nums tracking-wide text-brand"
                        >
                          {formatTime(story.publishedAt)}
                        </time>
                        <h3 className="text-sm font-semibold leading-snug text-ink transition-colors group-hover:text-brand">
                          {story.title}
                        </h3>
                      </Link>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="px-5 py-6 text-sm leading-relaxed text-zinc-500">
                  No hay alertas de último momento por ahora.
                </p>
              )}

              <div className="border-t border-rule px-5 py-3">
                <Link
                  href="/ultimo-momento"
                  className="group inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:text-brand"
                >
                  Ver toda la cobertura
                  <span
                    aria-hidden="true"
                    className="transition-transform group-hover:translate-x-0.5"
                  >
                    →
                  </span>
                </Link>
              </div>
            </section>

            <Suspense fallback={<AgendaSkeleton />}>
              <QuienJuegaHoy />
            </Suspense>

            <section
              id="newsletter"
              className="relative scroll-mt-20 overflow-hidden bg-navy px-6 py-7 text-white"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-3 -top-12 font-serif text-[9rem] font-black leading-none text-white/[0.04]"
              >
                P
              </span>
              <div className="relative">
                <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-white/45">
                  Newsletter
                </p>
                <h2 className="mt-2 font-serif text-2xl font-bold leading-tight">
                  La mañana de Celiad
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-white/65">
                  Las cinco noticias que tenés que leer para empezar el día. De
                  lunes a viernes, en tu correo.
                </p>
                <div className="mt-5">
                  <NewsletterForm idPrefix="portada-newsletter" source="portada" />
                </div>
              </div>
            </section>
          </aside>
        </div>

        <section
          aria-labelledby="mas-noticias"
          className="mt-16 border-t-2 border-ink pt-5"
        >
          <div className="mb-8 flex items-end justify-between gap-6">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-brand">
                La agenda del día
              </p>
              <h2
                id="mas-noticias"
                className="mt-1 font-serif text-3xl font-bold tracking-tight sm:text-4xl"
              >
                Más noticias
              </h2>
            </div>
            <Link
              href="/noticias"
              className="group hidden shrink-0 items-center gap-2 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:text-brand sm:inline-flex"
            >
              Ver todas
              <span
                aria-hidden="true"
                className="transition-transform group-hover:translate-x-0.5"
              >
                →
              </span>
            </Link>
          </div>

          {secondary.length > 0 ? (
            <div className="grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {secondary.map((story) => (
                <NewsCard key={story.id} article={story} />
              ))}
            </div>
          ) : (
            <p className="border border-dashed border-rule bg-white px-6 py-10 text-center text-sm text-zinc-500">
              No hay más notas publicadas por ahora.
            </p>
          )}

          <div className="mt-9 flex justify-center sm:hidden">
            <Link
              href="/noticias"
              className="border border-ink px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:border-brand hover:text-brand"
            >
              Ver todas las noticias
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}

function AgendaSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="border-t-4 border-navy bg-white shadow-[0_1px_2px_rgba(26,26,26,0.06)]"
    >
      <div className="border-b border-rule px-5 py-3.5">
        <div className="h-2.5 w-24 animate-pulse rounded-sm bg-rule" />
        <div className="mt-2 h-6 w-36 animate-pulse rounded-sm bg-rule" />
      </div>
      <div className="border-b border-rule bg-paper px-5 py-2">
        <div className="h-3 w-40 animate-pulse rounded-sm bg-rule" />
      </div>
      <div className="divide-y divide-rule/70">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="space-y-2 px-4 py-3">
            <div className="h-2.5 w-full animate-pulse rounded-sm bg-rule" />
            <div className="h-5 w-4/5 animate-pulse rounded-sm bg-rule" />
            <div className="h-5 w-3/5 animate-pulse rounded-sm bg-rule" />
          </div>
        ))}
      </div>
    </div>
  );
}

function OpinionSkeleton() {
  return (
    <section className="mt-16 bg-sand">
      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        <div className="h-14 w-56 animate-pulse rounded-sm bg-ink/10" />
        <div className="mt-8 grid gap-8 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="space-y-3">
              <div className="h-8 w-full animate-pulse rounded-sm bg-ink/10" />
              <div className="h-8 w-4/5 animate-pulse rounded-sm bg-ink/10" />
              <div className="h-16 w-full animate-pulse rounded-sm bg-ink/10" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

async function OpinionSection() {
  await connection();

  const opinions = await getOpinionNews(3);

  if (opinions.length === 0) return null;

  const gridClass =
    opinions.length === 1
      ? "max-w-2xl"
      : opinions.length === 2
        ? "md:grid-cols-2"
        : "md:grid-cols-3";

  return (
    <section aria-labelledby="opinion" className="mt-16 bg-sand">
      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        <div className="flex items-end justify-between gap-6 border-b border-ink/15 pb-5">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-brand">
              Las firmas de la casa
            </p>
            <h2
              id="opinion"
              className="mt-1 font-serif text-3xl font-bold tracking-tight sm:text-4xl"
            >
              Opinión
            </h2>
          </div>
          <Link
            href="/opinion"
            className="group hidden shrink-0 items-center gap-2 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:text-brand sm:inline-flex"
          >
            Todas las columnas
            <span
              aria-hidden="true"
              className="transition-transform group-hover:translate-x-0.5"
            >
              →
            </span>
          </Link>
        </div>

        <div className={`grid gap-8 pt-8 ${gridClass}`}>
          {opinions.map((article, index) => (
            <article
              key={article.id}
              className={`flex h-full flex-col ${
                index > 0 && opinions.length > 1
                  ? "md:border-l md:border-ink/10 md:pl-8"
                  : ""
              }`}
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[9px] font-bold uppercase tracking-[0.12em]">
                <span className="text-brand">Opinión</span>
                <span aria-hidden="true" className="text-ink/25">
                  ·
                </span>
                <span className="text-zinc-500">{article.category}</span>
              </div>
              <h3 className="mt-2 font-serif text-2xl font-bold leading-tight tracking-[-0.01em]">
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
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy text-[10px] font-bold tracking-wider text-white"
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
                <time
                  dateTime={article.publishedAt}
                  className="mt-4 block text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400"
                >
                  {formatShortDate(article.publishedAt)}
                </time>
              </div>
            </article>
          ))}
        </div>

        <div className="mt-8 sm:hidden">
          <Link
            href="/opinion"
            className="inline-flex border border-ink/30 px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:border-brand hover:text-brand"
          >
            Todas las columnas
          </Link>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <Suspense fallback={<HomeSkeleton />}>
        <HomeContent />
      </Suspense>
      <Suspense fallback={<OpinionSkeleton />}>
        <OpinionSection />
      </Suspense>
    </>
  );
}
