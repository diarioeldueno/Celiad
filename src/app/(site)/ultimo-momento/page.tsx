import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { NewsImage } from "@/components/news-image";
import { getCategoryHref } from "@/lib/categories";
import { formatTime, toArgentinaIso } from "@/lib/format";
import { getBreakingNews } from "@/lib/news";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Último momento",
  description:
    "Alertas y noticias en desarrollo, actualizadas por la redacción de Celiad.",
  path: "/ultimo-momento",
});

function LiveDot() {
  return (
    <span aria-hidden="true" className="relative flex h-2 w-2">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-75" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-brand" />
    </span>
  );
}

function BreakingSkeleton() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <div className="h-12 w-72 animate-pulse rounded-sm bg-rule" />
      <div className="mt-8 space-y-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="h-24 animate-pulse bg-white" />
        ))}
      </div>
    </div>
  );
}

async function BreakingContent() {
  await connection();

  const breaking = await getBreakingNews(100);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <header className="border-b-2 border-ink pb-6">
        <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.22em] text-brand">
          <LiveDot />
          Cobertura en vivo
        </div>
        <h1 className="mt-2 font-serif text-4xl font-bold tracking-[-0.02em] sm:text-5xl">
          Último momento
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-600 sm:text-base">
          Las noticias que se están desarrollando ahora mismo y las alertas de
          la redacción, ordenadas por hora de publicación.
        </p>
      </header>

      {breaking.length > 0 ? (
        <ol className="mt-8 divide-y divide-rule">
          {breaking.map((article) => (
            <li key={article.id} className="py-6">
              <div className="grid gap-4 sm:grid-cols-[72px_minmax(0,1fr)_150px] sm:items-start">
                <time
                  dateTime={toArgentinaIso(article.publishedAt)}
                  className="text-sm font-bold tabular-nums tracking-wide text-brand"
                >
                  {formatTime(article.publishedAt)}
                </time>

                <div>
                  <h2 className="font-serif text-2xl font-bold leading-tight tracking-[-0.01em]">
                    <Link
                      href={`/noticias/${article.slug}`}
                      className="transition-colors hover:text-brand"
                    >
                      {article.title}
                    </Link>
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                    {article.excerpt}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
                    <Link
                      href={getCategoryHref(article.category)}
                      className="transition-colors hover:text-brand"
                    >
                      {article.category}
                    </Link>
                    <span aria-hidden="true">·</span>
                    <span>Por {article.author}</span>
                  </div>
                </div>

                <Link
                  href={`/noticias/${article.slug}`}
                  className="relative hidden aspect-[4/3] overflow-hidden bg-zinc-100 sm:block"
                >
                  <NewsImage
                    src={article.image}
                    alt={`Imagen de la nota: ${article.title}`}
                    sizes="150px"
                    className="object-cover transition-transform duration-700 hover:scale-[1.05]"
                  />
                </Link>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <div className="mt-8 border border-dashed border-rule bg-white px-6 py-16 text-center">
          <p className="font-serif text-2xl font-bold">
            No hay alertas de último momento
          </p>
          <p className="mt-3 text-sm leading-relaxed text-zinc-600">
            Cuando la redacción publique una noticia marcada como último
            momento, va a aparecer acá.
          </p>
          <Link
            href="/noticias"
            className="mt-6 inline-flex border border-ink px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:border-brand hover:text-brand"
          >
            Ver todas las noticias
          </Link>
        </div>
      )}

      <div className="mt-8 border-t border-rule pt-5">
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

export default function BreakingPage() {
  return (
    <Suspense fallback={<BreakingSkeleton />}>
      <BreakingContent />
    </Suspense>
  );
}
