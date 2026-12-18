import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { NewsCard } from "@/components/news-card";
import { CATEGORIES, getCategoryHref } from "@/lib/categories";
import { getArticlePlainText } from "@/lib/news-content";
import { getPublicNews } from "@/lib/news";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Buscar",
  description:
    "Buscá noticias, columnas e informes especiales en el archivo de Celiad.",
  path: "/buscar",
  noIndex: true,
});

type SearchPageProps = {
  searchParams: Promise<{ q?: string }>;
};

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es");
}

function SearchSkeleton() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="h-14 w-72 animate-pulse rounded-sm bg-rule" />
      <div className="mt-6 h-12 w-full max-w-2xl animate-pulse bg-rule" />
      <div className="mt-10 grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index}>
            <div className="aspect-[16/10] animate-pulse bg-rule" />
            <div className="mt-4 h-7 w-full animate-pulse rounded-sm bg-rule" />
            <div className="mt-2 h-7 w-3/4 animate-pulse rounded-sm bg-rule" />
          </div>
        ))}
      </div>
    </div>
  );
}

async function SearchContent({ searchParams }: SearchPageProps) {
  await connection();

  const params = await searchParams;
  const query = (params.q ?? "").trim().slice(0, 120);
  const normalizedQuery = normalize(query);
  const allNews = await getPublicNews();
  const results = normalizedQuery
    ? allNews.filter((article) => {
        const corpus = normalize(
          [
            article.title,
            article.excerpt,
            getArticlePlainText(article.body),
            article.author,
            article.category,
            article.opinion ? "opinion columna" : "noticia",
          ].join(" "),
        );

        return corpus.includes(normalizedQuery);
      })
    : [];

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="border-b-2 border-ink pb-6">
        <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-brand">
          Archivo Celiad
        </p>
        <h1 className="mt-1 font-serif text-4xl font-bold tracking-[-0.02em] sm:text-5xl">
          Buscar
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-600 sm:text-base">
          Encontrá noticias, columnas de opinión e informes especiales por
          título, autor, sección o contenido.
        </p>

        <form
          action="/buscar"
          method="get"
          role="search"
          className="mt-6 flex max-w-2xl flex-col gap-2 sm:flex-row"
        >
          <div className="min-w-0 flex-1">
            <label htmlFor="buscar-q" className="sr-only">
              Palabras clave
            </label>
            <input
              id="buscar-q"
              name="q"
              type="search"
              defaultValue={query}
              placeholder="Buscar por tema, autor o sección…"
              autoFocus
              className="w-full border border-rule bg-white px-4 py-3 text-sm text-ink shadow-sm placeholder:text-zinc-500 focus:border-brand focus:outline-none focus-visible:ring-1 focus-visible:ring-brand"
            />
          </div>
          <button
            type="submit"
            className="bg-brand px-6 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-brand-dark"
          >
            Buscar
          </button>
        </form>
      </header>

      {query ? (
        <>
          <div className="mt-8 flex flex-wrap items-baseline justify-between gap-3 border-b border-rule pb-4">
            <p className="font-serif text-2xl font-bold tracking-tight">
              Resultados para “{query}”
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
              {results.length}{" "}
              {results.length === 1 ? "resultado" : "resultados"}
            </p>
          </div>

          {results.length > 0 ? (
            <div className="mt-8 grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {results.map((article) => (
                <NewsCard key={article.id} article={article} />
              ))}
            </div>
          ) : (
            <div className="mt-8 border border-dashed border-rule bg-white px-6 py-14 text-center">
              <p className="font-serif text-2xl font-bold">
                No encontramos resultados
              </p>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-zinc-600">
                Probá con otra palabra, revisá la ortografía o buscá por el
                nombre de una sección.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {CATEGORIES.slice(0, 6).map((category) => (
                  <Link
                    key={category.slug}
                    href={getCategoryHref(category.name)}
                    className="border border-rule bg-paper px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-600 transition-colors hover:border-brand hover:text-brand"
                  >
                    {category.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="border border-rule bg-white p-6 shadow-sm sm:p-8">
            <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-brand">
              Sugerencias
            </p>
            <h2 className="mt-2 font-serif text-2xl font-bold tracking-tight">
              Empezá por una sección
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600">
              También podés buscar por nombre de columnista o por una palabra
              clave, como “inflación”, “Selección” o “Congreso”.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {CATEGORIES.map((category) => (
                <Link
                  key={category.slug}
                  href={getCategoryHref(category.name)}
                  className="border border-rule bg-paper px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-600 transition-colors hover:border-brand hover:text-brand"
                >
                  {category.name}
                </Link>
              ))}
            </div>
          </div>

          <aside className="border-t-4 border-navy bg-white p-5 shadow-sm">
            <h2 className="text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-500">
              Atajos
            </h2>
            <ul className="mt-3 divide-y divide-rule/70">
              <li>
                <Link
                  href="/noticias"
                  className="group flex items-center justify-between gap-2 py-2.5 text-sm font-semibold text-ink transition-colors hover:text-brand"
                >
                  Todas las noticias
                  <span aria-hidden="true">→</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/opinion"
                  className="group flex items-center justify-between gap-2 py-2.5 text-sm font-semibold text-ink transition-colors hover:text-brand"
                >
                  Opinión
                  <span aria-hidden="true">→</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/edicion-impresa"
                  className="group flex items-center justify-between gap-2 py-2.5 text-sm font-semibold text-ink transition-colors hover:text-brand"
                >
                  Edición impresa
                  <span aria-hidden="true">→</span>
                </Link>
              </li>
            </ul>
          </aside>
        </div>
      )}
    </div>
  );
}

export default function SearchPage({ searchParams }: SearchPageProps) {
  return (
    <Suspense fallback={<SearchSkeleton />}>
      <SearchContent searchParams={searchParams} />
    </Suspense>
  );
}
