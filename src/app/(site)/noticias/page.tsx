import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { NewsCard } from "@/components/news-card";
import { CATEGORIES, getCategoryHref } from "@/lib/categories";
import { getPublicNewsArticles } from "@/lib/news";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Todas las noticias",
  description:
    "La cobertura completa de Celiad: política, economía, internacional, deportes, sociedad, cultura, educación, salud, tecnología, ciencia e informes especiales.",
  path: "/noticias",
});

function NewsIndexSkeleton() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="h-12 w-80 animate-pulse rounded-sm bg-rule" />
      <div className="mt-10 grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 9 }).map((_, index) => (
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

async function NewsIndexContent() {
  await connection();

  const news = await getPublicNewsArticles();

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="border-b-2 border-ink pb-6">
        <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-brand">
          Actualidad
        </p>
        <h1 className="mt-1 font-serif text-4xl font-bold tracking-[-0.02em] sm:text-5xl">
          Todas las noticias
        </h1>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
          <p className="max-w-2xl text-sm leading-relaxed text-zinc-600 sm:text-base">
            La cobertura completa de la redacción, ordenada de la más reciente a
            la más antigua.
          </p>
          <p className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
            {news.length} {news.length === 1 ? "nota" : "notas"}
          </p>
        </div>

        <nav aria-label="Filtrar por sección" className="mt-6 flex flex-wrap gap-2">
          {CATEGORIES.map((category) => (
            <Link
              key={category.slug}
              href={getCategoryHref(category.name)}
              className="border border-rule bg-white px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-600 transition-colors hover:border-brand hover:text-brand"
            >
              {category.name}
            </Link>
          ))}
        </nav>
      </header>

      {news.length > 0 ? (
        <div className="mt-10 grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {news.map((article) => (
            <NewsCard key={article.id} article={article} />
          ))}
        </div>
      ) : (
        <div className="mt-10 border border-dashed border-rule bg-white px-6 py-16 text-center">
          <p className="font-serif text-2xl font-bold">
            Todavía no hay noticias publicadas
          </p>
          <p className="mt-3 text-sm leading-relaxed text-zinc-600">
            Las notas que se publiquen desde el panel van a aparecer acá.
          </p>
        </div>
      )}
    </div>
  );
}

export default function NewsIndexPage() {
  return (
    <Suspense fallback={<NewsIndexSkeleton />}>
      <NewsIndexContent />
    </Suspense>
  );
}
