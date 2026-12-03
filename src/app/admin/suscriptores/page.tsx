import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { NewsletterSendForm } from "@/components/admin/newsletter-send-form";
import { SubscriberDeleteForm } from "@/components/admin/subscriber-delete-form";
import {
  formatLongDate,
  formatShortDate,
  formatTime,
} from "@/lib/format";
import { getPublicNewsArticles } from "@/lib/news";
import {
  getNewsletterCampaigns,
  getNewsletterConfig,
  getTodayCampaign,
} from "@/lib/newsletter-campaigns";
import { getSubscribers } from "@/lib/subscribers";

export const metadata: Metadata = {
  title: "Suscriptores",
};

type SubscribersPageProps = {
  searchParams: Promise<{
    enviado?: string;
    "ya-enviado"?: string;
    eliminado?: string;
    error?: string;
  }>;
};

const ERROR_MESSAGES: Record<string, string> = {
  "id-invalido": "No se pudo identificar al suscriptor.",
  "no-encontrado": "El suscriptor que intentaste eliminar ya no existe.",
};

function StatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string | number;
  hint: string;
  tone?: "default" | "positive" | "warning" | "navy";
}) {
  const valueClass =
    tone === "positive"
      ? "text-emerald-700"
      : tone === "warning"
        ? "text-amber-700"
        : tone === "navy"
          ? "text-navy"
          : "text-ink";

  return (
    <div className="border border-rule bg-white p-5 shadow-sm">
      <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-400">
        {label}
      </p>
      <p
        className={`mt-2 font-serif text-4xl font-bold leading-none ${valueClass}`}
      >
        {value}
      </p>
      <p className="mt-2 text-[11px] text-zinc-500">{hint}</p>
    </div>
  );
}

function SubscribersSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-20 animate-pulse border border-rule bg-white" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-28 animate-pulse border border-rule bg-white"
          />
        ))}
      </div>
      <div className="h-80 animate-pulse border border-rule bg-white" />
      <div className="h-64 animate-pulse border border-rule bg-white" />
    </div>
  );
}

async function SubscribersContent({ searchParams }: SubscribersPageProps) {
  await connection();

  const [subscribers, campaigns, todayCampaign, news, params] =
    await Promise.all([
      getSubscribers(),
      getNewsletterCampaigns(),
      getTodayCampaign(),
      getPublicNewsArticles(),
      searchParams,
    ]);

  const config = getNewsletterConfig();
  const subscriberCount = subscribers.length;
  const latestSubscriber = subscribers[0] ?? null;
  const articleOptions = news.slice(0, 8).map((article) => ({
    id: article.id,
    title: article.title,
    category: article.category,
    author: article.author,
    dateLabel: formatShortDate(article.publishedAt),
  }));

  const notice = params.enviado
    ? "La edición de hoy quedó registrada correctamente."
    : params["ya-enviado"]
      ? "Ya se envió el newsletter de hoy. El próximo envío se habilita mañana."
      : params.eliminado
        ? "El suscriptor se eliminó de la lista."
        : null;
  const error = params.error
    ? (ERROR_MESSAGES[params.error] ??
      "Ocurrió un error al procesar la solicitud.")
    : null;

  let formDisabledReason: string | null = null;

  if (subscriberCount === 0) {
    formDisabledReason =
      "Todavía no hay suscriptores. Cuando alguien se suscriba desde el sitio, el formulario de envío se va a habilitar.";
  } else if (articleOptions.length === 0) {
    formDisabledReason =
      "No hay noticias públicas para incluir. Publicá una nota o volvé a habilitar alguna desde el panel de noticias.";
  } else if (todayCampaign) {
    formDisabledReason =
      "El newsletter de hoy ya está registrado. Para cuidar a los suscriptores, el sistema permite un solo envío por día.";
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-brand">
            Panel editorial
          </p>
          <h1 className="mt-1 font-serif text-4xl font-bold tracking-tight">
            Suscriptores
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600">
            Administrá la lista del newsletter y enviá una selección de las
            últimas noticias. Hay un límite estricto de un envío por día.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/newsletters"
            target="_blank"
            rel="noopener noreferrer"
            className="border border-ink px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:border-brand hover:text-brand"
          >
            Ver página pública ↗
          </Link>
          {subscriberCount > 0 && (
            <a
              href="/admin/suscriptores/exportar"
              className="border border-rule bg-white px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-600 transition-colors hover:border-brand hover:text-brand"
            >
              Exportar CSV
            </a>
          )}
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

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Suscriptores"
          value={subscriberCount}
          hint={subscriberCount === 1 ? "correo en la lista" : "correos en la lista"}
        />
        <StatCard
          label="Última alta"
          value={
            latestSubscriber
              ? formatShortDate(latestSubscriber.createdAt)
              : "Sin altas"
          }
          hint={
            latestSubscriber
              ? "suscriptor más reciente"
              : "todavía no hay suscripciones"
          }
          tone="positive"
        />
        <StatCard
          label="Ediciones"
          value={campaigns.length}
          hint={
            campaigns.length === 1
              ? "envío registrado"
              : "envíos registrados"
          }
          tone="navy"
        />
        <StatCard
          label="Envío de hoy"
          value={todayCampaign ? "Hecho" : "Libre"}
          hint={
            todayCampaign
              ? `Registrado a las ${formatTime(todayCampaign.sentAt)} hs`
              : "Se puede enviar una edición"
          }
          tone={todayCampaign ? "positive" : "warning"}
        />
      </div>

      <div
        className={`mt-6 border-l-4 px-4 py-3 text-sm leading-relaxed ${
          config.configured
            ? "border-emerald-600 bg-emerald-50 text-emerald-800"
            : "border-amber-500 bg-amber-50 text-amber-900"
        }`}
      >
        {config.configured ? (
          <p>
            Resend está configurado. Los correos se envían desde{" "}
            <code className="break-all font-semibold">{config.from}</code> y los
            enlaces usan <code className="break-all">{config.siteUrl}</code>.
          </p>
        ) : (
          <p>
            <strong>Modo local.</strong> Los envíos se registran en el historial,
            pero no se entregan correos. Para activar la entrega real configurá{" "}
            <code>RESEND_API_KEY</code> y <code>NEWSLETTER_FROM_EMAIL</code> en
            el entorno.
          </p>
        )}
      </div>

      {todayCampaign && (
        <section
          aria-labelledby="envio-de-hoy"
          className={`mt-6 border p-5 shadow-sm ${
            todayCampaign.mode === "email"
              ? "border-emerald-200 bg-white"
              : "border-amber-200 bg-white"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-400">
                Envío de hoy
              </p>
              <h2
                id="envio-de-hoy"
                className="mt-1 font-serif text-2xl font-bold leading-tight"
              >
                {todayCampaign.subject}
              </h2>
              <p className="mt-2 text-sm text-zinc-600">
                {formatLongDate(todayCampaign.sentAt)} ·{" "}
                {formatTime(todayCampaign.sentAt)} hs ·{" "}
                {todayCampaign.recipientCount}{" "}
                {todayCampaign.recipientCount === 1
                  ? "destinatario"
                  : "destinatarios"}
              </p>
            </div>
            <span
              className={`px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.14em] ${
                todayCampaign.mode === "email"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {todayCampaign.mode === "email"
                ? "Enviado por correo"
                : "Registro local"}
            </span>
          </div>

          <p className="mt-4 border-t border-rule pt-3 text-[11px] leading-relaxed text-zinc-500">
            {todayCampaign.mode === "email"
              ? `Entregados: ${todayCampaign.deliveredCount}. Fallidos: ${todayCampaign.failedCount}.`
              : "No se enviaron correos porque Resend no está configurado. Este registro consume el cupo diario."}
          </p>

          {todayCampaign.articleTitles.length > 0 && (
            <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
              Incluyó: {todayCampaign.articleTitles.join(" · ")}
            </p>
          )}
        </section>
      )}

      <section
        aria-labelledby="enviar-newsletter"
        className="mt-6 border border-rule bg-white shadow-sm"
      >
        <div className="border-b border-rule px-4 py-4 sm:px-5">
          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-brand">
            Newsletter
          </p>
          <h2
            id="enviar-newsletter"
            className="mt-1 font-serif text-2xl font-bold tracking-tight"
          >
            Enviar las últimas noticias
          </h2>
          <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-zinc-500">
            Elegí hasta seis notas públicas. El correo se arma con el asunto, la
            bajada y una bajada de baja personalizada para cada suscriptor.
          </p>
        </div>

        <div className="p-4 sm:p-5">
          {formDisabledReason ? (
            <div className="border border-dashed border-rule bg-paper px-5 py-8 text-center">
              <p className="font-serif text-xl font-bold">
                El envío no está disponible ahora
              </p>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-zinc-600">
                {formDisabledReason}
              </p>
              {subscriberCount === 0 && (
                <Link
                  href="/newsletters#suscribite"
                  target="_blank"
            rel="noopener noreferrer"
                  className="mt-5 inline-flex border border-ink px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:border-brand hover:text-brand"
                >
                  Abrir formulario de suscripción ↗
                </Link>
              )}
            </div>
          ) : (
            <NewsletterSendForm
              articles={articleOptions}
              subscriberCount={subscriberCount}
              defaultSubject={`La mañana de Celiad · ${formatLongDate(new Date())}`}
              defaultIntro="Las noticias más importantes de la jornada, seleccionadas por la redacción de Celiad."
              emailConfigured={config.configured}
            />
          )}
        </div>
      </section>

      <section
        aria-labelledby="historial-envios"
        className="mt-8 border border-rule bg-white shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-4 py-4 sm:px-5">
          <div>
            <h2
              id="historial-envios"
              className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500"
            >
              Historial de envíos
            </h2>
            <p className="mt-1 text-[11px] text-zinc-500">
              Cada edición registrada queda guardada con sus destinatarios y el
              resultado del envío.
            </p>
          </div>
          <span className="text-[10px] text-zinc-400">
            {campaigns.length}{" "}
            {campaigns.length === 1 ? "edición" : "ediciones"}
          </span>
        </div>

        {campaigns.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-rule bg-paper text-[9px] font-bold uppercase tracking-[0.12em] text-zinc-500">
                  <th scope="col" className="px-4 py-3 sm:px-5">
                    Fecha
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Edición
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Destinatarios
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Resultado
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule/70">
                {campaigns.map((campaign) => (
                  <tr key={campaign.id} className="align-top">
                    <td className="whitespace-nowrap px-4 py-4 text-[11px] text-zinc-500 sm:px-5">
                      <time dateTime={campaign.sentAt} className="block">
                        {formatShortDate(campaign.sentAt)}
                      </time>
                      <span className="text-zinc-400">
                        {formatTime(campaign.sentAt)} hs
                      </span>
                    </td>
                    <td className="max-w-md px-4 py-4">
                      <p className="font-semibold leading-snug text-ink">
                        {campaign.subject}
                      </p>
                      {campaign.articleTitles.length > 0 && (
                        <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-zinc-400">
                          {campaign.articleTitles.join(" · ")}
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-[11px] text-zinc-600">
                      {campaign.recipientCount}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4">
                      <span
                        className={`px-2 py-1 text-[9px] font-bold uppercase tracking-[0.1em] ${
                          campaign.mode === "email"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {campaign.mode === "email" ? "Correo" : "Local"}
                      </span>
                      {campaign.mode === "email" && (
                        <p className="mt-1 text-[10px] text-zinc-400">
                          {campaign.deliveredCount} entregados
                          {campaign.failedCount > 0
                            ? ` · ${campaign.failedCount} fallidos`
                            : ""}
                        </p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-5 py-8 text-center text-sm leading-relaxed text-zinc-500">
            Todavía no se envió ninguna edición. El primer envío va a aparecer
            acá.
          </p>
        )}
      </section>

      <section
        aria-labelledby="lista-suscriptores"
        className="mt-8 border border-rule bg-white shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-4 py-4 sm:px-5">
          <div>
            <h2
              id="lista-suscriptores"
              className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500"
            >
              Lista de suscriptores
            </h2>
            <p className="mt-1 text-[11px] text-zinc-500">
              Los correos se guardan en{" "}
              <code className="text-zinc-700">data/subscribers.json</code>.
            </p>
          </div>
          <span className="text-[10px] text-zinc-400">
            {subscriberCount}{" "}
            {subscriberCount === 1 ? "suscriptor" : "suscriptores"}
          </span>
        </div>

        {subscribers.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-rule bg-paper text-[9px] font-bold uppercase tracking-[0.12em] text-zinc-500">
                  <th scope="col" className="px-4 py-3 sm:px-5">
                    Correo
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Origen
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Alta
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Acción
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule/70">
                {subscribers.map((subscriber) => (
                  <tr key={subscriber.id}>
                    <td className="break-all px-4 py-3 text-sm font-medium text-ink sm:px-5">
                      {subscriber.email}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[11px] text-zinc-500">
                      {subscriber.source || "sitio"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[11px] text-zinc-500">
                      <time dateTime={subscriber.createdAt}>
                        {formatShortDate(subscriber.createdAt)}
                      </time>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <SubscriberDeleteForm
                        id={subscriber.id}
                        email={subscriber.email}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-6 py-12 text-center">
            <p className="font-serif text-2xl font-bold">
              Todavía no hay suscriptores
            </p>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-zinc-600">
              Compartí la página de newsletters para que los lectores se
              suscriban. Cada alta va a aparecer en esta lista.
            </p>
            <Link
              href="/newsletters#suscribite"
              target="_blank"
            rel="noopener noreferrer"
              className="mt-6 inline-flex bg-brand px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-brand-dark"
            >
              Abrir suscripción ↗
            </Link>
          </div>
        )}
      </section>

      <p className="mt-5 text-[11px] leading-relaxed text-zinc-400">
        El límite de un envío por día se controla con la fecha de Argentina
        (America/Argentina/Buenos_Aires) y se guarda en{" "}
        <code>data/newsletter-campaigns.json</code>. Si eliminás un suscriptor,
        deja de recibir las próximas ediciones.
      </p>
    </>
  );
}

export default function SubscribersPage({ searchParams }: SubscribersPageProps) {
  return (
    <Suspense fallback={<SubscribersSkeleton />}>
      <SubscribersContent searchParams={searchParams} />
    </Suspense>
  );
}
