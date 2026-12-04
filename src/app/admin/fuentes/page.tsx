import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { CATEGORY_NAMES } from "@/lib/categories";
import { formatShortDate } from "@/lib/format";
import { sourceDisplayTitle, sourceHost } from "@/lib/news-sources";
import {
  listSavedSources,
  SOURCE_MEMORY_FILE_LABEL,
} from "@/lib/source-memory";
import { addSourceAction, deleteSourceAction } from "./actions";

export const metadata: Metadata = {
  title: "Fuentes IA",
};

const inputClass =
  "w-full border border-rule bg-white px-3 py-2.5 text-sm text-ink shadow-sm placeholder:text-zinc-400 focus:border-brand focus:outline-none focus-visible:ring-1 focus-visible:ring-brand";

const labelClass =
  "block text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-600";

type SourcesPageProps = {
  searchParams: Promise<{
    guardada?: string;
    eliminada?: string;
    error?: string;
  }>;
};

const ERROR_MESSAGES: Record<string, string> = {
  url: "Pegá la URL de la fuente que querés guardar.",
  invalida:
    "La URL no es válida. Tiene que empezar con http:// o https:// y ser un enlace real.",
  "id-invalido": "No se pudo identificar la fuente que querés eliminar.",
  "no-encontrada": "La fuente que intentaste eliminar ya no existe.",
};

function SourcesSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-24 animate-pulse border border-rule bg-white" />
      <div className="h-72 animate-pulse border border-rule bg-white" />
      <div className="h-56 animate-pulse border border-rule bg-white" />
    </div>
  );
}

async function SourcesContent({ searchParams }: SourcesPageProps) {
  await connection();

  const [sources, params] = await Promise.all([
    listSavedSources(),
    searchParams,
  ]);

  const notice = params.guardada
    ? "La fuente se guardó en la memoria de la redacción."
    : params.eliminada
      ? "La fuente se eliminó de la memoria."
      : null;
  const error = params.error
    ? (ERROR_MESSAGES[params.error] ??
      "Ocurrió un error al procesar la solicitud.")
    : null;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-brand">
            Panel editorial
          </p>
          <h1 className="mt-1 font-serif text-4xl font-bold tracking-tight">
            Fuentes IA
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600">
            La redacción guarda acá los enlaces que ya usó. En las próximas
            consignas, la IA recibe como contexto las fuentes relacionadas con
            el tema y solo puede citar URLs reales de esta memoria o de las que
            pegues en el formulario.
          </p>
        </div>
        <div className="border border-rule bg-white px-4 py-3 text-right shadow-sm">
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-400">
            Fuentes guardadas
          </p>
          <p className="mt-1 font-serif text-3xl font-bold leading-none text-navy">
            {sources.length}
          </p>
          <p className="mt-1 text-[10px] text-zinc-500">
            {SOURCE_MEMORY_FILE_LABEL}
          </p>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="mt-6 border-l-4 border-emerald-600 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-6 border-l-4 border-brand bg-brand/5 px-4 py-3 text-sm text-brand"
        >
          {error}
        </div>
      )}

      <section className="mt-8 border border-rule bg-white p-5 shadow-sm sm:p-6">
        <div className="border-b border-rule pb-4">
          <h2 className="font-serif text-xl font-bold">Agregar una fuente</h2>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
            Podés cargar una nota, un informe o un documento oficial. El título
            es opcional: si lo dejás vacío se usa el dominio.
          </p>
        </div>

        <form action={addSourceAction} className="mt-5 space-y-4">
          <div>
            <label htmlFor="source-url" className={labelClass}>
              URL
            </label>
            <input
              id="source-url"
              name="url"
              type="url"
              required
              placeholder="https://…"
              className={`${inputClass} mt-2`}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="source-title" className={labelClass}>
                Título (opcional)
              </label>
              <input
                id="source-title"
                name="title"
                type="text"
                maxLength={180}
                placeholder="Cómo identificar la fuente"
                className={`${inputClass} mt-2`}
              />
            </div>

            <div>
              <label htmlFor="source-category" className={labelClass}>
                Sección
              </label>
              <select
                id="source-category"
                name="category"
                defaultValue=""
                className={`${inputClass} mt-2`}
              >
                <option value="">Sin categoría</option>
                {CATEGORY_NAMES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="source-tags" className={labelClass}>
              Etiquetas (opcional)
            </label>
            <input
              id="source-tags"
              name="tags"
              type="text"
              placeholder="reforma fiscal, congreso, presupuesto"
              className={`${inputClass} mt-2`}
            />
            <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500">
              Separadas por comas. Ayudan a que la fuente aparezca cuando la
              consigna trata un tema parecido.
            </p>
          </div>

          <button
            type="submit"
            className="bg-brand px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-brand-dark"
          >
            Guardar fuente
          </button>
        </form>
      </section>

      <section className="mt-8 border border-rule bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-4">
          <h2 className="font-serif text-xl font-bold">Memoria de la redacción</h2>
          <Link
            href="/admin"
            className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500 transition-colors hover:text-brand"
          >
            ← Volver al panel
          </Link>
        </div>

        {sources.length === 0 ? (
          <p className="px-5 py-8 text-sm leading-relaxed text-zinc-600">
            Todavía no hay fuentes guardadas. Cuando redactes una nota con IA o
            cargues una fuente acá, va a quedar disponible para las próximas
            consignas.
          </p>
        ) : (
          <ul className="divide-y divide-rule">
            {sources.map((source) => (
              <li
                key={source.id}
                className="flex flex-wrap items-start justify-between gap-4 px-5 py-4"
              >
                <div className="min-w-0 flex-1">
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-words font-serif text-lg font-bold leading-snug text-ink transition-colors hover:text-brand"
                  >
                    {sourceDisplayTitle(source)}
                  </a>
                  <p className="mt-0.5 break-all text-[11px] text-zinc-500">
                    {sourceHost(source.url)} · {source.url}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] uppercase tracking-[0.1em] text-zinc-500">
                    <span className="font-bold text-brand">
                      {source.category}
                    </span>
                    <span>
                      Actualizada el {formatShortDate(source.updatedAt)}
                    </span>
                  </div>
                  {source.tags.length > 0 && (
                    <p className="mt-1 text-[11px] text-zinc-500">
                      {source.tags.join(" · ")}
                    </p>
                  )}
                </div>

                <form action={deleteSourceAction}>
                  <input type="hidden" name="id" value={source.id} />
                  <button
                    type="submit"
                    className="border border-rule px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-zinc-500 transition-colors hover:border-brand hover:text-brand"
                  >
                    Eliminar
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export default function SourcesPage({ searchParams }: SourcesPageProps) {
  return (
    <Suspense fallback={<SourcesSkeleton />}>
      <SourcesContent searchParams={searchParams} />
    </Suspense>
  );
}
