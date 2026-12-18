import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { NewsCard } from "@/components/news-card";
import { NewsImage } from "@/components/news-image";
import { NewsletterForm } from "@/components/newsletter-form";
import {
  CATEGORIES,
  getCategoryBySlug,
  getCategoryHref,
} from "@/lib/categories";
import { formatArticleDate, getReadingTime, toArgentinaIso } from "@/lib/format";
import { getSectionNews, isBreakingActive } from "@/lib/news";
import { buildPageMetadata } from "@/lib/seo";

type SectionPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: SectionPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = getCategoryBySlug(slug);

  if (!category) {
    return buildPageMetadata({
      title: "Sección no encontrada",
      description: "La sección que buscás no existe o fue movida.",
      path: `/seccion/${slug}`,
      noIndex: true,
      noFollow: true,
    });
  }

  return buildPageMetadata({
    title: category.name,
    description: category.description,
    path: `/seccion/${category.slug}`,
  });
}

function SectionSkeleton() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="h-4 w-40 animate-pulse rounded-sm bg-rule" />
      <div className="mt-7 h-12 w-72 animate-pulse rounded-sm bg-rule" />
      <div className="mt-4 h-5 w-full max-w-xl animate-pulse rounded-sm bg-rule" />
      <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div>
          <div className="grid gap-6 border-b border-rule pb-8 sm:grid-cols-2">
            <div className="aspect-[16/10] animate-pulse bg-rule" />
            <div className="space-y-3">
              <div className="h-4 w-32 animate-pulse rounded-sm bg-rule" />
              <div className="h-10 w-full animate-pulse rounded-sm bg-rule" />
              <div className="h-10 w-4/5 animate-pulse rounded-sm bg-rule" />
              <div className="h-5 w-full animate-pulse rounded-sm bg-rule" />
            </div>
          </div>
          <div className="mt-10 grid gap-x-7 gap-y-10 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index}>
                <div className="aspect-[16/10] animate-pulse bg-rule" />
                <div className="mt-4 h-7 w-full animate-pulse rounded-sm bg-rule" />
                <div className="mt-2 h-7 w-3/4 animate-pulse rounded-sm bg-rule" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

async function SectionContent({ params }: SectionPageProps) {
  const { slug } = await params;

  await connection();

  const category = getCategoryBySlug(slug);
  if (!category) notFound();

  const { main, rest } = await getSectionNews(category.name);
  const total = (main ? 1 : 0) + rest.length;
  const otherSections = CATEGORIES.filter((item) => item.slug !== category.slug);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <nav aria-label="Ubicación" className="text-[10px] text-zinc-500">
        <ol className="flex flex-wrap items-center gap-2 uppercase tracking-[0.14em]">
          <li>
            <Link href="/" className="transition-colors hover:text-brand">
              Portada
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li className="font-semibold text-ink">{category.name}</li>
        </ol>
      </nav>

      <header className="mt-6 border-b-2 border-ink pb-6">
        <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-brand">
          Sección
        </p>
        <h1 className="mt-1 font-serif text-4xl font-bold tracking-[-0.02em] sm:text-5xl">
          {category.name}
        </h1>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
          <p className="max-w-2xl text-sm leading-relaxed text-zinc-600 sm:text-base">
            {category.description}
          </p>
          <p className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
            {total} {total === 1 ? "nota publicada" : "notas publicadas"}
          </p>
        </div>
      </header>

      <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div>
          {main ? (
            <>
              <article className="border-b-2 border-rule pb-8">
                <div className="grid gap-6 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-center">
                  <figure>
                    <Link
                      href={`/noticias/${main.slug}`}
                      className="group relative block aspect-[16/10] overflow-hidden bg-zinc-200"
                    >
                      <NewsImage
                        src={main.image}
                        alt={`Imagen de la nota: ${main.title}`}
                        preload
                        sizes="(min-width: 1024px) 460px, (min-width: 768px) 45vw, 100vw"
                        className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                      />
                      <span className="absolute left-0 top-0 bg-white/95 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-brand">
                        Principal
                      </span>
                      {isBreakingActive(main) && (
                        <span className="absolute bottom-0 right-0 bg-brand px-2 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-white">
                          Último momento
                        </span>
                      )}
                    </Link>
                  </figure>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={getCategoryHref(main.category)}
                        className="bg-brand px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-brand-dark"
                      >
                        {main.category}
                      </Link>
                      <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-500">
                        Nota principal de la sección
                      </span>
                    </div>

                    <h2 className="mt-3 font-serif text-3xl font-bold leading-[1.08] tracking-[-0.02em] text-ink sm:text-4xl">
                      <Link
                        href={`/noticias/${main.slug}`}
                        className="transition-colors duration-200 hover:text-brand"
                      >
                        {main.title}
                      </Link>
                    </h2>

                    <p className="mt-3 text-base leading-relaxed text-zinc-600">
                      {main.excerpt}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-[11px] text-zinc-500">
                      <span className="font-semibold text-ink">
                        Por {main.author}
                      </span>
                      <span
                        aria-hidden="true"
                        className="h-1 w-1 rounded-full bg-zinc-300"
                      />
                      <time dateTime={toArgentinaIso(main.publishedAt)}>
                        {formatArticleDate(main.publishedAt)}
                      </time>
                      <span
                        aria-hidden="true"
                        className="hidden h-1 w-1 rounded-full bg-zinc-300 sm:block"
                      />
                      <span className="hidden sm:inline">
                        {getReadingTime(main.body)}
                      </span>
                    </div>
                  </div>
                </div>
              </article>

              <section aria-labelledby="mas-de-seccion" className="mt-10">
                <div className="flex items-end justify-between gap-4 border-b border-rule pb-4">
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-brand">
                      Seguí leyendo
                    </p>
                    <h2
                      id="mas-de-seccion"
                      className="mt-1 font-serif text-2xl font-bold tracking-tight sm:text-3xl"
                    >
                      Más de {category.name}
                    </h2>
                  </div>
                  <p className="shrink-0 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                    {rest.length} {rest.length === 1 ? "nota" : "notas"}
                  </p>
                </div>

                {rest.length > 0 ? (
                  <div className="mt-8 grid gap-x-7 gap-y-10 sm:grid-cols-2">
                    {rest.map((article) => (
                      <NewsCard
                        key={article.id}
                        article={article}
                        imageSizes="(min-width: 1024px) 30vw, (min-width: 640px) 50vw, 100vw"
                      />
                    ))}
                  </div>
                ) : (
                  <p className="mt-6 border border-dashed border-rule bg-white px-5 py-8 text-center text-sm leading-relaxed text-zinc-500">
                    Por ahora esta sección tiene solo su nota principal. Las
                    próximas publicaciones van a aparecer acá.
                  </p>
                )}
              </section>
            </>
          ) : (
            <div className="border border-dashed border-rule bg-white px-6 py-14 text-center">
              <p className="font-serif text-2xl font-bold">
                Todavía no hay notas en {category.name}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-zinc-600">
                Las próximas publicaciones de esta sección van a aparecer acá.
              </p>
              <Link
                href="/noticias"
                className="mt-6 inline-flex border border-ink px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:border-brand hover:text-brand"
              >
                Ver todas las noticias
              </Link>
            </div>
          )}
        </div>

        <aside className="space-y-6 self-start lg:sticky lg:top-20">
          <section className="border-t-4 border-ink bg-white px-5 py-5">
            <h2 className="text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-500">
              Otras secciones
            </h2>
            <ul className="mt-4 grid grid-cols-2 gap-x-4">
              {otherSections.map((item) => (
                <li key={item.slug} className="border-b border-rule/70">
                  <Link
                    href={getCategoryHref(item.name)}
                    className="group flex items-center justify-between gap-2 py-2.5 text-xs font-semibold text-ink transition-colors hover:text-brand"
                  >
                    {item.name}
                    <span
                      aria-hidden="true"
                      className="text-zinc-500 transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                    >
                      →
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="bg-navy px-5 py-6 text-white">
            <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-white/45">
              Newsletter
            </p>
            <h2 className="mt-2 font-serif text-2xl font-bold leading-tight">
              La mañana de Celiad
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-white/65">
              Un resumen breve para entender la agenda antes del mediodía.
            </p>
            <div className="mt-5">
              <NewsletterForm
                idPrefix={`seccion-${category.slug}-newsletter`}
                source={`seccion-${category.slug}`}
              />
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

export default function SectionPage({ params }: SectionPageProps) {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <SectionContent params={params} />
    </Suspense>
  );
}
