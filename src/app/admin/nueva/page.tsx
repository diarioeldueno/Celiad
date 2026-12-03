import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { NewsForm } from "@/components/admin/news-form";
import { getNowForDateTimeLocal } from "@/lib/format";

export const metadata: Metadata = {
  title: "Nueva noticia",
};

function FormSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-64 animate-pulse border border-rule bg-white" />
      <div className="h-80 animate-pulse border border-rule bg-white" />
    </div>
  );
}

async function NewNewsContent() {
  await connection();

  return (
    <NewsForm defaultPublishedAt={getNowForDateTimeLocal()} />
  );
}

export default function NewNewsPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/admin"
        className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500 transition-colors hover:text-brand"
      >
        ← Volver al panel
      </Link>

      <header className="mt-4 border-b-2 border-ink pb-5">
        <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-brand">
          Publicar
        </p>
        <h1 className="mt-1 font-serif text-4xl font-bold tracking-tight">
          Nueva noticia
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600">
          La nota se va a publicar en la portada, en su sección y en su propia
          página de lectura apenas guardes los cambios.
        </p>
      </header>

      <div className="mt-6">
        <Suspense fallback={<FormSkeleton />}>
          <NewNewsContent />
        </Suspense>
      </div>
    </div>
  );
}
