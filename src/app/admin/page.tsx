import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArticleVisibilityActions } from "@/components/admin/article-visibility-actions";
import { DeleteNewsForm } from "@/components/admin/delete-news-form";
import { IngestButton } from "@/components/admin/ingest-button";
import { CATEGORY_NAMES } from "@/lib/categories";
import {
  formatArticleDate,
  formatLongDate,
  formatTime,
  getDateKey,
} from "@/lib/format";
import { getNews, isArticlePublic, isBreakingActive } from "@/lib/news";
import type { NewsArticle } from "@/lib/news-types";
import { getSubscriberCount } from "@/lib/subscribers";
import { getSupabaseConfigStatus } from "@/lib/supabase";

export const metadata: Metadata = {
  title: "Noticias",
};

type AdminPageProps = {
  searchParams: Promise<{
    guardada?: string;
    eliminada?: string;
    oculta?: string;
    publicada?: string;
    error?: string;
  }>;
};

const ERROR_MESSAGES: Record<string, string> = {
  "id-invalido": "No se pudo identificar la noticia que querías modificar.",
  "no-encontrada": "La noticia que intentaste modificar ya no existe.",
};

function StatusBadges({ article }: { article: NewsArticle }) {
  const isPublic = isArticlePublic(article);

  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {article.opinion && (
        <span className="border border-navy/20 bg-navy/5 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-navy">
          Opinión
        </span>
      )}
      {!isPublic && (
        <span className="bg-amber-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-amber-800">
          Oculta al público
        </span>
      )}
      {isPublic && article.featured && (
        <span className="bg-navy px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-white">
          Principal
        </span>
      )}
      {isPublic && article.sectionFeatured && (
        <span className="border border-brand/30 bg-brand/5 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-brand">
          Principal de sección
        </span>
      )}
      {isPublic && isBreakingActive(article) && (
        <span className="bg-brand/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-brand">
          Último momento
        </span>
      )}
      {article.breaking && !isBreakingActive(article) && (
        <span className="border border-rule px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-zinc-400">
          Último momento vencido
        </span>
      )}
      {!article.showOnHome && (
        <span className="border border-rule px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-zinc-500">
          Quitada de portada
        </span>
      )}
      {!article.showInSection && (
        <span className="border border-rule px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-zinc-500">
          Quitada de sección
        </span>
      )}
      {isPublic &&
        !article.opinion &&
        !article.featured &&
        !article.sectionFeatured &&
        !article.breaking && (
          <span className="border border-rule px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-zinc-400">
            Publicada
          </span>
        )}
    </div>
  );
}

type AdminSectionGroup = {
  name: string;
  articles: NewsArticle[];
};

type AdminDateGroup = {
  key: string;
  date: string;
  total: number;
  sections: AdminSectionGroup[];
};

function groupNewsByDateAndSection(news: NewsArticle[]): AdminDateGroup[] {
  const dates = new Map<
    string,
    { date: string; sections: Map<string, NewsArticle[]> }
  >();

  for (const article of news) {
    const key = getDateKey(article.publishedAt);
    const dateGroup = dates.get(key) ?? {
      date: article.publishedAt,
      sections: new Map<string, NewsArticle[]>(),
    };
    const section = dateGroup.sections.get(article.category) ?? [];
    section.push(article);
    dateGroup.sections.set(article.category, section);
    dates.set(key, dateGroup);
  }

  const knownOrder = new Map<string, number>(
    CATEGORY_NAMES.map((name, index): [string, number] => [name, index]),
  );

  return [...dates.entries()].map(([key, group]) => {
    const sectionNames = [...group.sections.keys()].sort((a, b) => {
      const aIndex = knownOrder.get(a) ?? Number.MAX_SAFE_INTEGER;
      const bIndex = knownOrder.get(b) ?? Number.MAX_SAFE_INTEGER;

      if (aIndex !== bIndex) return aIndex - bIndex;
      return a.localeCompare(b, "es");
    });

    const sections = sectionNames.map((name) => ({
      name,
      articles: group.sections.get(name) ?? [],
    }));

    return {
      key,
      date: group.date,
      total: sections.reduce(
        (total, section) => total + section.articles.length,
        0,
      ),
      sections,
    };
  });
}

function AdminNewsRow({ article }: { article: NewsArticle }) {
  const isPublic = isArticlePublic(article);

  return (
    <li className="px-4 py-4 sm:px-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
            <time
              dateTime={article.publishedAt}
              className="tabular-nums"
            >
              {formatTime(article.publishedAt)} hs
            </time>
            <span aria-hidden="true">·</span>
            <span>{article.opinion ? "Opinión" : "Noticia"}</span>
            {!isPublic && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700">Solo en el panel</span>
              </>
            )}
          </div>

          <Link
            href={`/admin/${article.id}/editar`}
            className="mt-1.5 block font-serif text-lg font-bold leading-snug text-ink transition-colors hover:text-brand"
          >
            {article.title}
          </Link>
          <p className="mt-1 text-[11px] text-zinc-500">
            Por {article.author}
          </p>
          <p className="mt-1 break-all text-[10px] text-zinc-400">
            /noticias/{article.slug}
          </p>

          <StatusBadges article={article} />
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 lg:max-w-[20rem] lg:justify-end">
          <Link
            href={`/admin/${article.id}/editar`}
            className="text-[10px] font-bold uppercase tracking-[0.12em] text-navy transition-colors hover:text-brand"
          >
            Editar
          </Link>
          {isPublic && (
            <Link
              href={`/noticias/${article.slug}`}
              className="text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-400 transition-colors hover:text-brand"
            >
              Ver
            </Link>
          )}
          <Link
            href={`/admin/${article.id}/editar#instagram`}
            className="text-[10px] font-bold uppercase tracking-[0.12em] text-brand transition-colors hover:text-brand-dark"
            title="Piezas y caption de Instagram"
          >
            Instagram
          </Link>
          <ArticleVisibilityActions
            id={article.id}
            title={article.title}
            showOnHome={article.showOnHome}
            showInSection={article.showInSection}
          />
          <DeleteNewsForm
            id={article.id}
            title={article.title}
            compact
          />
        </div>
      </div>
    </li>
  );
}

function AdminListSkeleton() {
  return (
    <div className="mt-8 space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={index}
            className="h-24 animate-pulse border border-rule bg-white"
          />
        ))}
      </div>
      <div className="h-14 animate-pulse bg-white" />
      <div className="space-y-px">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="h-24 animate-pulse bg-white" />
        ))}
      </div>
    </div>
  );
}

async function AdminContent({ searchParams }: AdminPageProps) {
  await connection();

  const [news, subscriberCount, params] = await Promise.all([
    getNews(),
    getSubscriberCount(),
    searchParams,
  ]);
  const supabase = getSupabaseConfigStatus();

  const publicNews = news.filter(isArticlePublic);
  const hiddenCount = news.length - publicNews.length;
  const opinionCount = news.filter((article) => article.opinion).length;
  const groups = groupNewsByDateAndSection(news);

  const notice =
    params.guardada === "creada"
      ? "La noticia se publicó correctamente."
      : params.guardada === "actualizada"
        ? "Los cambios se guardaron correctamente."
        : params.oculta === "portada"
          ? "La nota se quitó de la portada. Conserva su estado en la sección y sigue disponible en este panel."
          : params.oculta === "seccion"
            ? "La nota se quitó de su sección. Conserva su estado en la portada y sigue disponible en este panel."
            : params.publicada === "portada"
              ? "La nota volvió a publicarse en la portada."
              : params.publicada === "seccion"
                ? "La nota volvió a publicarse en su sección."
                : params.publicada
                  ? "La nota volvió a publicarse en la portada y en su sección."
                  : params.eliminada
                    ? "La noticia se eliminó de todo el sitio."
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
            Noticias
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600">
            Desde acá podés crear, editar y controlar qué notas se ven en la
            portada, en su sección y en el sitio público. Las notas ocultas
            siguen listadas en este panel.
          </p>
        </div>
        <div className="flex flex-wrap items-start justify-end gap-2">
          <IngestButton />
          <Link
            href="/admin/nueva"
            className="inline-flex bg-brand px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-brand-dark"
          >
            + Nueva noticia
          </Link>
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

      <div
        className={`mt-6 flex flex-col gap-1 border-l-4 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between ${
          supabase.mode === "supabase"
            ? "border-emerald-600 bg-emerald-50 text-emerald-800"
            : "border-amber-500 bg-amber-50 text-amber-900"
        }`}
      >
        <p className="font-semibold">
          {supabase.mode === "supabase"
            ? "Conectado a Supabase"
            : "Modo local (respaldo)"}
        </p>
        <p className="text-[12px] leading-relaxed opacity-80">
          {supabase.mode === "supabase"
            ? "Las noticias y los suscriptores se leen y guardan en Supabase."
            : supabase.configured
              ? "La URL y la clave pública están cargadas. Agregá SUPABASE_SERVICE_ROLE_KEY en .env.local para guardar en Supabase."
              : "Faltan NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY. Mientras tanto se usa data/*.json."}
        </p>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="border border-rule bg-white p-5 shadow-sm">
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-400">
            Total
          </p>
          <p className="mt-2 font-serif text-4xl font-bold leading-none">
            {news.length}
          </p>
          <p className="mt-2 text-[11px] text-zinc-500">
            {news.length === 1 ? "nota en el panel" : "notas en el panel"}
          </p>
        </div>

        <div className="border border-rule bg-white p-5 shadow-sm">
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-400">
            Visibles
          </p>
          <p className="mt-2 font-serif text-4xl font-bold leading-none text-emerald-700">
            {publicNews.length}
          </p>
          <p className="mt-2 text-[11px] text-zinc-500">
            en el sitio público
          </p>
        </div>

        <div className="border border-rule bg-white p-5 shadow-sm">
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-400">
            Ocultas
          </p>
          <p className="mt-2 font-serif text-4xl font-bold leading-none text-amber-700">
            {hiddenCount}
          </p>
          <p className="mt-2 text-[11px] text-zinc-500">solo visibles acá</p>
        </div>

        <div className="border border-rule bg-white p-5 shadow-sm">
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-400">
            Opinión
          </p>
          <p className="mt-2 font-serif text-4xl font-bold leading-none text-navy">
            {opinionCount}
          </p>
          <p className="mt-2 text-[11px] text-zinc-500">
            {opinionCount === 1 ? "columna en el panel" : "columnas en el panel"}
          </p>
        </div>

        <div className="border border-rule bg-white p-5 shadow-sm">
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-400">
            Suscriptores
          </p>
          <p className="mt-2 font-serif text-4xl font-bold leading-none">
            {subscriberCount}
          </p>
          <p className="mt-2 text-[11px] text-zinc-500">
            {subscriberCount === 1
              ? "suscriptor al newsletter"
              : "suscriptores al newsletter"}
          </p>
        </div>
      </div>

      <div className="mt-8 border border-rule bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-rule px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h2 className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">
              Todas las noticias
            </h2>
            <p className="mt-1 text-[11px] text-zinc-500">
              Agrupadas por fecha de publicación y, dentro de cada fecha, por
              sección.
            </p>
          </div>
          <span className="text-[10px] text-zinc-400">
            {groups.length} {groups.length === 1 ? "fecha" : "fechas"} ·{" "}
            {news.length} {news.length === 1 ? "nota" : "notas"}
          </span>
        </div>

        {groups.length > 0 ? (
          <div>
            {groups.map((group) => (
              <section
                key={group.key}
                aria-labelledby={`fecha-${group.key}`}
                className="border-b border-rule last:border-b-0"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 bg-paper px-4 py-3 sm:px-5">
                  <h3
                    id={`fecha-${group.key}`}
                    className="font-serif text-xl font-bold tracking-tight"
                  >
                    {formatLongDate(group.date)}
                  </h3>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                    {group.total} {group.total === 1 ? "nota" : "notas"}
                  </span>
                </div>

                {group.sections.map((section) => (
                  <div
                    key={`${group.key}-${section.name}`}
                    className="border-t border-rule/70"
                  >
                    <div className="flex items-center justify-between gap-3 bg-white px-4 py-2 sm:px-5">
                      <h4 className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand">
                        {section.name}
                      </h4>
                      <span className="text-[10px] text-zinc-400">
                        {section.articles.length}
                      </span>
                    </div>

                    <ul className="divide-y divide-rule/70 border-t border-rule/70">
                      {section.articles.map((article) => (
                        <AdminNewsRow key={article.id} article={article} />
                      ))}
                    </ul>
                  </div>
                ))}
              </section>
            ))}
          </div>
        ) : (
          <div className="px-6 py-14 text-center">
            <p className="font-serif text-2xl font-bold">
              Todavía no hay noticias
            </p>
            <p className="mt-3 text-sm leading-relaxed text-zinc-600">
              Creá la primera nota para que aparezca en la portada del diario.
            </p>
            <Link
              href="/admin/nueva"
              className="mt-6 inline-flex bg-brand px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-brand-dark"
            >
              Crear noticia
            </Link>
          </div>
        )}
      </div>

      <p className="mt-5 text-[11px] leading-relaxed text-zinc-400">
        Última actualización del listado:{" "}
        {formatArticleDate(new Date().toISOString())}. Portada y sección se
        administran por separado: podés quitar una nota de un lugar sin afectar
        el otro. Si no está en ninguno, queda visible solo en este panel.
      </p>
    </>
  );
}

export default function AdminPage({ searchParams }: AdminPageProps) {
  return (
    <Suspense fallback={<AdminListSkeleton />}>
      <AdminContent searchParams={searchParams} />
    </Suspense>
  );
}
