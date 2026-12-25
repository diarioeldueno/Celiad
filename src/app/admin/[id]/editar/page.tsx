import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { DeleteNewsForm } from "@/components/admin/delete-news-form";
import { ArticleVisibilityActions } from "@/components/admin/article-visibility-actions";
import { InstagramAssetsPanel } from "@/components/admin/instagram-assets-panel";
import { NewsForm } from "@/components/admin/news-form";
import { buildInstagramAssets } from "@/lib/instagram";
import { isArticlePublic, getNewsById } from "@/lib/news";

export const metadata: Metadata = {
  title: "Editar noticia",
};

type EditNewsPageProps = {
  params: Promise<{ id: string }>;
};

function EditSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-40 animate-pulse rounded-sm bg-rule" />
      <div className="h-64 animate-pulse border border-rule bg-white" />
      <div className="h-80 animate-pulse border border-rule bg-white" />
    </div>
  );
}

async function EditNewsContent({ params }: EditNewsPageProps) {
  const { id } = await params;

  await connection();

  const article = await getNewsById(id);
  if (!article) notFound();

  const isPublic = isArticlePublic(article);

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/admin"
        className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500 transition-colors hover:text-brand"
      >
        ← Volver al panel
      </Link>

      <header className="mt-4 flex flex-wrap items-end justify-between gap-4 border-b-2 border-ink pb-5">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-brand">
            Editar
          </p>
          <h1 className="mt-1 font-serif text-4xl font-bold tracking-tight">
            Editar noticia
          </h1>
          <p className="mt-2 break-all text-[11px] text-zinc-500">
            /noticias/{article.slug}
          </p>
        </div>
        {isPublic ? (
          <Link
            href={`/noticias/${article.slug}`}
            className="border border-ink px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:border-brand hover:text-brand"
          >
            Ver nota ↗
          </Link>
        ) : (
          <span className="border border-amber-300 bg-amber-50 px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-amber-800">
            Oculta al público
          </span>
        )}
      </header>

      <InstagramAssetsPanel
        assets={buildInstagramAssets(article)}
        isPublic={isPublic}
      />

      <div className="mt-10">
        <NewsForm article={article} />
      </div>

      <section className="mt-10 border border-rule bg-white p-5 shadow-sm">
        <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-500">
          Visibilidad en el sitio
        </p>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-600">
          Si quitás la nota de la portada o de su sección, deja de mostrarse en
          todo el sitio público. No se borra: sigue en el panel hasta que la
          elimines de todo.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
          <ArticleVisibilityActions
            id={article.id}
            title={article.title}
            showOnHome={article.showOnHome}
            showInSection={article.showInSection}
          />
        </div>
      </section>

      <section className="mt-10 border border-brand/30 bg-white p-5 shadow-sm">
        <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-brand">
          Zona de riesgo
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-md text-sm leading-relaxed text-zinc-600">
            Eliminar de todo quita la noticia de la portada, de su sección, de
            las listas y de su página de lectura. Esta acción no se puede
            deshacer.
          </p>
          <DeleteNewsForm id={article.id} title={article.title} />
        </div>
      </section>
    </div>
  );
}

export default function EditNewsPage({ params }: EditNewsPageProps) {
  return (
    <Suspense fallback={<EditSkeleton />}>
      <EditNewsContent params={params} />
    </Suspense>
  );
}
