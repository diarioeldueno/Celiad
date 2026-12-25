import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { NewsletterForm } from "@/components/newsletter-form";
import { formatLongDate, formatTime, toArgentinaIso } from "@/lib/format";
import { getNewsletterCampaigns } from "@/lib/newsletter-campaigns";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Newsletters",
  description:
    "La mañana de Celiad: una selección diaria de las noticias más importantes, curada por la redacción y enviada a tu correo.",
  path: "/newsletters",
});

const BENEFITS = [
  {
    number: "01",
    title: "Contexto, no ruido",
    description:
      "Una selección breve de las noticias que importan, con la mirada de la redacción y sin repetir lo que ya viste en todos lados.",
  },
  {
    number: "02",
    title: "Lectura en cinco minutos",
    description:
      "La edición está pensada para recorrerla en el viaje al trabajo o con el primer café. Podés abrir cada nota completa cuando quieras.",
  },
  {
    number: "03",
    title: "Una sola vez por día",
    description:
      "No vas a recibir cadenas de correos: hay un límite estricto de una edición diaria. Si no hay nada relevante, no te escribimos.",
  },
];

function NewslettersSkeleton() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="h-16 w-80 animate-pulse rounded-sm bg-rule" />
      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-28 animate-pulse border border-rule bg-white"
            />
          ))}
        </div>
        <div className="h-96 animate-pulse bg-navy/10" />
      </div>
    </div>
  );
}

async function NewslettersContent() {
  await connection();

  const campaigns = (await getNewsletterCampaigns()).filter(
    (campaign) => campaign.mode === "email",
  );
  const latestCampaign = campaigns[0] ?? null;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
      <header className="border-b-2 border-ink pb-6">
        <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-brand">
          Newsletters de Celiad
        </p>
        <div className="mt-1 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-serif text-4xl font-bold tracking-[-0.02em] sm:text-5xl">
              La mañana de Celiad
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-600 sm:text-base">
              La selección diaria de noticias para entender la agenda antes del
              mediodía. Política, economía, mundo y sociedad, explicadas con
              contexto por la redacción.
            </p>
          </div>
          <a
            href="#suscribite"
            className="inline-flex shrink-0 items-center gap-2 bg-brand px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-brand-dark"
          >
            Quiero recibirlo
            <span aria-hidden="true">→</span>
          </a>
        </div>
      </header>

      <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div>
          <section aria-labelledby="que-es" className="border-t-4 border-navy bg-white px-5 py-6 shadow-sm sm:px-7 sm:py-8">
            <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-brand">
              Una edición distinta
            </p>
            <h2
              id="que-es"
              className="mt-2 font-serif text-3xl font-bold leading-tight tracking-tight"
            >
              El diario que llega antes que la agenda
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-600 sm:text-base">
              Cada mañana elegimos las noticias que marcan el día y las
              ordenamos para que puedas entender qué pasó, por qué importa y qué
              conviene seguir. Sin titulares infinitos ni alertas que no llevan
              a ningún lado.
            </p>
            <div className="mt-6 grid gap-4 border-t border-rule pt-5 sm:grid-cols-3">
              <div>
                <p className="font-serif text-3xl font-bold text-brand">6</p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-500">
                  noticias por edición
                </p>
              </div>
              <div>
                <p className="font-serif text-3xl font-bold text-brand">1</p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-500">
                  envío por día
                </p>
              </div>
              <div>
                <p className="font-serif text-3xl font-bold text-brand">0</p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-500">
                  costo para leerlo
                </p>
              </div>
            </div>
          </section>

          <section aria-labelledby="que-incluye" className="mt-10">
            <div className="border-b border-rule pb-4">
              <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-brand">
                Cómo lo hacemos
              </p>
              <h2
                id="que-incluye"
                className="mt-1 font-serif text-3xl font-bold tracking-tight"
              >
                Qué vas a encontrar
              </h2>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {BENEFITS.map((benefit) => (
                <article
                  key={benefit.number}
                  className="border border-rule bg-white p-5 shadow-sm"
                >
                  <p className="font-serif text-3xl font-bold leading-none text-brand/35">
                    {benefit.number}
                  </p>
                  <h3 className="mt-4 font-serif text-xl font-bold leading-tight">
                    {benefit.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                    {benefit.description}
                  </p>
                </article>
              ))}
            </div>
          </section>

          <section aria-labelledby="ultimas-ediciones" className="mt-10">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-4">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-brand">
                  Archivo
                </p>
                <h2
                  id="ultimas-ediciones"
                  className="mt-1 font-serif text-3xl font-bold tracking-tight"
                >
                  Últimas ediciones
                </h2>
              </div>
              <span className="pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                {campaigns.length}{" "}
                {campaigns.length === 1 ? "edición enviada" : "ediciones enviadas"}
              </span>
            </div>

            {latestCampaign ? (
              <>
                <article className="mt-6 border-l-4 border-brand bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-500">
                    <span className="text-brand">Última edición</span>
                    <span aria-hidden="true">·</span>
                    <time dateTime={toArgentinaIso(latestCampaign.sentAt)}>
                      {formatLongDate(latestCampaign.sentAt)}
                    </time>
                    <span aria-hidden="true">·</span>
                    <span>{formatTime(latestCampaign.sentAt)} hs</span>
                  </div>
                  <h3 className="mt-3 font-serif text-2xl font-bold leading-tight">
                    {latestCampaign.subject}
                  </h3>
                  {latestCampaign.articleTitles.length > 0 && (
                    <ul className="mt-4 space-y-2 border-t border-rule pt-4">
                      {latestCampaign.articleTitles.map((title) => (
                        <li
                          key={title}
                          className="flex gap-3 text-sm leading-relaxed text-zinc-600"
                        >
                          <span
                            aria-hidden="true"
                            className="mt-2 h-1 w-1 shrink-0 rounded-full bg-brand"
                          />
                          {title}
                        </li>
                      ))}
                    </ul>
                  )}
                </article>

                {campaigns.length > 1 && (
                  <ol className="mt-4 divide-y divide-rule border border-rule bg-white shadow-sm">
                    {campaigns.slice(1, 6).map((campaign) => (
                      <li
                        key={campaign.id}
                        className="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
                      >
                        <p className="font-serif text-lg font-bold leading-snug">
                          {campaign.subject}
                        </p>
                        <time
                          dateTime={toArgentinaIso(campaign.sentAt)}
                          className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500"
                        >
                          {formatLongDate(campaign.sentAt)}
                        </time>
                      </li>
                    ))}
                  </ol>
                )}
              </>
            ) : (
              <div className="mt-6 border border-dashed border-rule bg-white px-6 py-10 text-center">
                <p className="font-serif text-2xl font-bold">
                  La primera edición está en camino
                </p>
                <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-zinc-600">
                  Todavía no se envió ninguna edición. Suscribite para recibir la
                  primera y enterarte de las noticias que importan.
                </p>
              </div>
            )}
          </section>

          <section aria-labelledby="preguntas" className="mt-10 border-t border-rule pt-6">
            <h2
              id="preguntas"
              className="font-serif text-2xl font-bold tracking-tight"
            >
              Preguntas frecuentes
            </h2>
            <dl className="mt-5 space-y-5">
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-500">
                  ¿Cuándo llega?
                </dt>
                <dd className="mt-1 text-sm leading-relaxed text-zinc-600">
                  Se envía una edición por día como máximo. La redacción la arma
                  con las noticias más relevantes de la mañana.
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-500">
                  ¿Es gratis?
                </dt>
                <dd className="mt-1 text-sm leading-relaxed text-zinc-600">
                  Sí. Solo necesitás un correo electrónico. No compartimos tus
                  datos con terceros.
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-500">
                  ¿Cómo me doy de baja?
                </dt>
                <dd className="mt-1 text-sm leading-relaxed text-zinc-600">
                  Cada correo incluye un enlace personal para darte de baja con
                  un clic. También podés escribirnos a{" "}
                  <a
                    href="mailto:redaccion@celiad.online"
                    className="font-semibold text-brand underline-offset-4 hover:underline"
                  >
                    redaccion@celiad.online
                  </a>
                  .
                </dd>
              </div>
            </dl>
          </section>
        </div>

        <aside className="self-start lg:sticky lg:top-20">
          <section
            id="suscribite"
            aria-labelledby="suscribite-title"
            className="scroll-mt-20 bg-navy px-6 py-7 text-white shadow-sm"
          >
            <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-white/45">
              Suscripción gratuita
            </p>
            <h2
              id="suscribite-title"
              className="mt-2 font-serif text-3xl font-bold leading-tight"
            >
              La mañana de Celiad
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-white/65">
              Las noticias que tenés que leer para empezar el día. En tu correo,
              una vez por día.
            </p>
            <div className="mt-5">
              <NewsletterForm
                idPrefix="pagina-newsletters"
                source="pagina-newsletters"
              />
            </div>
            <p className="mt-5 border-t border-white/10 pt-4 text-[10px] leading-relaxed text-white/40">
              Podés darte de baja en cualquier momento desde el mismo correo.
              No enviamos publicidad de terceros.
            </p>
          </section>

          <section className="mt-6 border border-rule bg-white p-5 shadow-sm">
            <h2 className="text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-500">
              También podés leer
            </h2>
            <ul className="mt-3 divide-y divide-rule/70">
              <li>
                <Link
                  href="/noticias"
                  className="group flex items-center justify-between gap-2 py-2.5 text-sm font-semibold text-ink transition-colors hover:text-brand"
                >
                  Todas las noticias
                  <span
                    aria-hidden="true"
                    className="text-zinc-500 transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                  >
                    →
                  </span>
                </Link>
              </li>
              <li>
                <Link
                  href="/opinion"
                  className="group flex items-center justify-between gap-2 py-2.5 text-sm font-semibold text-ink transition-colors hover:text-brand"
                >
                  Opinión
                  <span
                    aria-hidden="true"
                    className="text-zinc-500 transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                  >
                    →
                  </span>
                </Link>
              </li>
              <li>
                <Link
                  href="/edicion-impresa"
                  className="group flex items-center justify-between gap-2 py-2.5 text-sm font-semibold text-ink transition-colors hover:text-brand"
                >
                  Edición impresa
                  <span
                    aria-hidden="true"
                    className="text-zinc-500 transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                  >
                    →
                  </span>
                </Link>
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

export default function NewslettersPage() {
  return (
    <Suspense fallback={<NewslettersSkeleton />}>
      <NewslettersContent />
    </Suspense>
  );
}
