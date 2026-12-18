import Link from "next/link";
import { NewsImage } from "@/components/news-image";
import { getCategoryHref } from "@/lib/categories";
import {
  formatShortDate,
  getReadingMinutes,
  toArgentinaIso,
} from "@/lib/format";
import { isBreakingActive } from "@/lib/news";
import type { NewsArticle } from "@/lib/news-types";

type NewsCardProps = {
  article: NewsArticle;
  imageSizes?: string;
  showExcerpt?: boolean;
};

export function NewsCard({
  article,
  imageSizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
  showExcerpt = true,
}: NewsCardProps) {
  const categoryHref = article.opinion
    ? "/opinion"
    : getCategoryHref(article.category);
  const categoryLabel = article.opinion ? "Opinión" : article.category;

  return (
    <article className="group flex h-full flex-col">
      <Link
        href={`/noticias/${article.slug}`}
        className="relative block aspect-[16/10] overflow-hidden bg-zinc-100"
      >
        <NewsImage
          src={article.image}
          alt={`Imagen de la nota: ${article.title}`}
          sizes={imageSizes}
          className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
        />
        <span className="absolute left-0 top-0 bg-white/95 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-brand">
          {categoryLabel}
        </span>
        {isBreakingActive(article) && (
          <span className="absolute bottom-0 right-0 bg-brand px-2 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-white">
            Último momento
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col pt-4">
        <h3 className="font-serif text-[1.4rem] font-bold leading-[1.18] tracking-[-0.01em] text-ink">
          <Link
            href={`/noticias/${article.slug}`}
            className="transition-colors group-hover:text-brand"
          >
            {article.title}
          </Link>
        </h3>

        {showExcerpt && (
          <p className="mt-2.5 text-sm leading-relaxed text-zinc-600">
            {article.excerpt}
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-4 text-[9px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
          <time dateTime={toArgentinaIso(article.publishedAt)}>
            {formatShortDate(article.publishedAt)}
          </time>
          <span aria-hidden="true">·</span>
          <span>Por {article.author}</span>
          <span aria-hidden="true">·</span>
          <span>{getReadingMinutes(article.body)} min</span>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <Link
            href={categoryHref}
            className="hidden transition-colors hover:text-brand sm:inline"
          >
            {categoryLabel}
          </Link>
        </div>
      </div>
    </article>
  );
}
