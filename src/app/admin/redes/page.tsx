import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import {
  ProcessQueueButtons,
  RequeueButton,
} from "@/components/admin/social-queue-controls";
import {
  formatArticleDate,
  formatShortDate,
  formatTime,
} from "@/lib/format";
import {
  getSocialQueueOverview,
  type SocialChannelSummary,
} from "@/lib/social-processor";
import type {
  SocialChannel,
  SocialChannelState,
  SocialQueueItem,
  SocialStatus,
} from "@/lib/social-queue";

export const metadata: Metadata = {
  title: "Redes",
};

export const maxDuration = 300;

type RedesPageProps = {
  searchParams: Promise<{
    procesado?: string;
    simulado?: string;
    reencolado?: string;
    resumen?: string;
    error?: string;
  }>;
};

const ERROR_MESSAGES: Record<string, string> = {
  proceso: "No se pudo completar la pasada de la cola. Revisá los registros del servidor.",
  reencolar:
    "No se pudieron reencolar los ítems seleccionados. Revisá los registros del servidor.",
};

const STATUS_LABELS: Record<SocialStatus, string> = {
  pending: "Pendiente",
  published: "Publicada",
  failed: "Fallida",
  skipped: "Omitida",
};

const STATUS_STYLES: Record<SocialStatus, string> = {
  pending: "border-sky-200 bg-sky-50 text-sky-800",
  published: "border-emerald-200 bg-emerald-50 text-emerald-800",
  failed: "border-brand/30 bg-brand/5 text-brand",
  skipped: "border-zinc-200 bg-zinc-100 text-zinc-600",
};

const SKIP_REASONS: Record<string, string> = {
  not_public: "La nota no es pública (oculta o sin imagen real).",
  article_missing: "La nota ya no existe en el sistema.",
  config_missing: "Faltan credenciales de esta red.",
};

function channelLabel(channel: SocialChannel) {
  return channel === "x" ? "X" : "Instagram";
}

function formatMoment(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "—";
  return `${formatShortDate(value)} · ${formatTime(value)} hs`;
}

function formatQueueDate(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Sin fecha";
  return formatArticleDate(value);
}

function StatusBadge({ status }: { status: SocialStatus }) {
  return (
    <span
      className={`inline-flex items-center border px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] ${STATUS_STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

function ChannelStatusBox({
  channel,
  state,
}: {
  channel: SocialChannel;
  state: SocialChannelState;
}) {
  const label = channelLabel(channel);
  const skipReason =
    state.status === "skipped" && state.lastError
      ? (SKIP_REASONS[state.lastError] ?? state.lastError)
      : null;

  return (
    <div className="border border-rule bg-paper/60 px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
          {label}
        </p>
        <StatusBadge status={state.status} />
      </div>

      <div className="mt-2 space-y-1 text-[11px] leading-relaxed text-zinc-600">
        {state.status === "published" && (
          <>
            <p>
              Publicada el {formatQueueDate(state.publishedAt ?? "")}.
            </p>
            {state.externalId && (
              <p className="break-all text-[10px] text-zinc-500">
                ID: <code className="text-zinc-700">{state.externalId}</code>
                {channel === "ig" && state.secondaryExternalId ? (
                  <>
                    {" · "}Historia:{" "}
                    <code className="text-zinc-700">
                      {state.secondaryExternalId}
                    </code>
                  </>
                ) : null}
              </p>
            )}
            {channel === "ig" &&
              state.externalId &&
              !state.secondaryExternalId && (
                <p className="text-amber-700">
                  Post publicado; falta completar la historia.
                </p>
              )}
          </>
        )}

        {state.status === "pending" && (
          <p>
            {state.attempts > 0
              ? `Reintento en curso (intento ${state.attempts}).`
              : "En espera de cupo, intervalo o próxima pasada."}
          </p>
        )}

        {state.status === "failed" && (
          <>
            <p>
              {state.nextAttemptAt
                ? `Reintento automático: ${formatMoment(state.nextAttemptAt)}.`
                : "Sin reintentos automáticos: reencolá el ítem para volver a intentar."}
            </p>
            <p className="text-[10px] text-zinc-500">
              Intentos: {state.attempts}
            </p>
          </>
        )}

        {state.status === "skipped" && (
          <p>
            {skipReason ?? "Omitida."}
            {state.attempts > 0 ? ` Intentos: ${state.attempts}.` : ""}
          </p>
        )}

        {state.lastError && state.status !== "skipped" && (
          <p className="break-words text-[10px] text-zinc-500">
            Último error: {state.lastError}
          </p>
        )}
      </div>
    </div>
  );
}

function QueueItemRow({ item }: { item: SocialQueueItem }) {
  const flags = [
    item.featured ? "Principal" : null,
    item.breaking ? "Último momento" : null,
    item.opinion ? "Opinión" : null,
  ].filter(Boolean);

  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Link
            href={`/admin/${item.articleId}/editar`}
            className="font-serif text-lg font-bold leading-snug text-ink transition-colors hover:text-brand"
          >
            {item.title}
          </Link>
          <p className="mt-1 flex flex-wrap gap-x-2 text-[11px] text-zinc-500">
            <span>{item.category || "Sin sección"}</span>
            <span aria-hidden="true">·</span>
            <span>{formatQueueDate(item.publishedAt)}</span>
            {flags.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-zinc-600">
                  {flags.join(" · ")}
                </span>
              </>
            )}
          </p>
          <p className="mt-1 flex flex-wrap gap-x-3 text-[10px] text-zinc-400">
            <span>Encolada {formatMoment(item.createdAt)}</span>
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="break-all underline decoration-zinc-300 underline-offset-2 transition-colors hover:text-brand"
            >
              {item.url.replace(/^https?:\/\//, "")} ↗
            </a>
          </p>
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <ChannelStatusBox channel="x" state={item.x} />
        <ChannelStatusBox channel="ig" state={item.ig} />
      </div>
    </li>
  );
}

function StatBox({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "default" | "positive" | "danger" | "muted" | "navy";
}) {
  const valueClass =
    tone === "positive"
      ? "text-emerald-700"
      : tone === "danger"
        ? "text-brand"
        : tone === "muted"
          ? "text-zinc-400"
          : tone === "navy"
            ? "text-navy"
            : "text-ink";

  return (
    <div className="border border-rule bg-white px-3 py-3">
      <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-400">
        {label}
      </p>
      <p className={`mt-1 font-serif text-2xl font-bold leading-none ${valueClass}`}>
        {value}
      </p>
      {hint && <p className="mt-1 text-[10px] text-zinc-500">{hint}</p>}
    </div>
  );
}

function ChannelCard({
  channel,
  summary,
  envVars,
  nowMs,
}: {
  channel: SocialChannel;
  summary: SocialChannelSummary;
  envVars: string;
  nowMs: number;
}) {
  const label = channelLabel(channel);
  const isX = channel === "x";
  const pendingOrFailed = summary.counts.pending + summary.counts.failed;
  const nextAllowedMs = summary.nextAllowedAt
    ? new Date(summary.nextAllowedAt).getTime()
    : NaN;
  const nextAllowedLabel =
    Number.isFinite(nextAllowedMs) && nextAllowedMs > nowMs
      ? formatMoment(summary.nextAllowedAt)
      : summary.lastPublishedAt
        ? "Habilitado"
        : "—";

  return (
    <section
      aria-labelledby={`canal-${channel}`}
      className="border border-rule bg-white shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-4">
        <div className="flex items-center gap-2">
          <h2
            id={`canal-${channel}`}
            className="font-serif text-xl font-bold text-ink"
          >
            {label}
          </h2>
          <span
            className={`inline-flex items-center border px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] ${
              summary.configured
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-amber-300 bg-amber-50 text-amber-900"
            }`}
          >
            {summary.configured ? "Configurada" : "Sin credenciales"}
          </span>
        </div>
        <p className="text-[10px] text-zinc-500">
          {isX ? "Cupo e intervalo propios de X" : "Cupo e intervalo propios de Instagram"}
        </p>
      </div>

      <div className="px-5 py-4">
        {!summary.configured && (
          <p className="mb-4 border-l-4 border-amber-500 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-900">
            Sin credenciales, los ítems pendientes o fallidos de esta red pasan
            a <strong>omitidos</strong> con motivo <code>config_missing</code>.
            La otra red, las piezas de Instagram y los feeds siguen funcionando.
            Configurá: <code className="break-all">{envVars}</code>.
          </p>
        )}

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <StatBox
            label="Hoy"
            value={`${summary.publishedToday}/${summary.dailyLimit}`}
            hint="publicadas / cupo diario"
            tone="navy"
          />
          <StatBox
            label="Restantes"
            value={summary.remainingToday}
            hint="cupo disponible hoy"
            tone={summary.remainingToday === 0 ? "danger" : "positive"}
          />
          <StatBox label="Pendientes" value={summary.counts.pending} />
          <StatBox
            label="Fallidas"
            value={summary.counts.failed}
            tone={summary.counts.failed > 0 ? "danger" : "muted"}
          />
          <StatBox
            label="Omitidas"
            value={summary.counts.skipped}
            tone="muted"
          />
          <StatBox
            label="Históricas"
            value={summary.counts.published}
            hint="publicadas en total"
            tone="positive"
          />
        </div>

        <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[11px] text-zinc-600">
          <div>
            <dt className="inline font-bold uppercase tracking-[0.1em] text-zinc-400">
              Intervalo mínimo:
            </dt>{" "}
            <dd className="inline">{summary.minIntervalMinutes} min</dd>
          </div>
          <div>
            <dt className="inline font-bold uppercase tracking-[0.1em] text-zinc-400">
              Último envío:
            </dt>{" "}
            <dd className="inline">{formatMoment(summary.lastPublishedAt)}</dd>
          </div>
          <div>
            <dt className="inline font-bold uppercase tracking-[0.1em] text-zinc-400">
              Próximo envío:
            </dt>{" "}
            <dd className="inline">{nextAllowedLabel}</dd>
          </div>
        </dl>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-rule pt-4">
          <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-400">
            Reencolar
          </span>
          <RequeueButton
            channel={channel}
            target="failed"
            label={`Reintentar fallidas (${summary.counts.failed})`}
            disabled={summary.counts.failed === 0}
          />
          <RequeueButton
            channel={channel}
            target="skipped"
            label={`Reencolar omitidas (${summary.counts.skipped})`}
            disabled={summary.counts.skipped === 0}
          />
          {pendingOrFailed > 0 && summary.configured && (
            <span className="text-[10px] text-zinc-500">
              Las fallidas con reintento programado se retoman solas al vencer
              el backoff.
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

function RedesSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-24 animate-pulse border border-rule bg-white" />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-72 animate-pulse border border-rule bg-white" />
        <div className="h-72 animate-pulse border border-rule bg-white" />
      </div>
      <div className="h-80 animate-pulse border border-rule bg-white" />
    </div>
  );
}

async function RedesContent({ searchParams }: RedesPageProps) {
  await connection();

  const [overview, params] = await Promise.all([
    getSocialQueueOverview(),
    searchParams,
  ]);
  const nowMs = new Date(overview.generatedAt).getTime();

  const summaryParam = params.resumen?.trim().slice(0, 300) ?? "";
  const requeuedCount = Number.parseInt(params.reencolado ?? "", 10);
  const notice = params.simulado
    ? `Simulación completada sin publicar ni modificar la cola.${summaryParam ? ` ${summaryParam}` : ""}`
    : params.procesado
      ? `Pasada ejecutada.${summaryParam ? ` ${summaryParam}` : ""}`
      : params.reencolado !== undefined
        ? Number.isFinite(requeuedCount) && requeuedCount > 0
          ? `Se reencolaron ${requeuedCount} ${requeuedCount === 1 ? "envío" : "envíos"} como pendientes y se disparó el procesamiento.`
          : "No había ítems en el estado elegido para reencolar."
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
            Redes
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600">
            Cola persistente y rate limiter para X e Instagram. Cada nota se
            registra una sola vez y se publica con cupos, intervalos y
            reintentos independientes por red. Las piezas de Instagram y los
            feeds RSS/XML se generan siempre, sin cupo.
          </p>
        </div>
        <ProcessQueueButtons />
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

      {!overview.enabled && (
        <div className="mt-6 border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>Cola deshabilitada.</strong> Con{" "}
          <code>SOCIAL_QUEUE_ENABLED=0</code> las notas nuevas no se registran
          ni el planificador publica. Las piezas de Instagram y los feeds
          siguen disponibles. Quitá esa variable (o ponela en <code>1</code>)
          para reactivarla.
        </div>
      )}

      <div
        className={`mt-6 border-l-4 px-4 py-3 text-sm leading-relaxed ${
          overview.storage === "supabase"
            ? "border-emerald-600 bg-emerald-50 text-emerald-800"
            : "border-amber-500 bg-amber-50 text-amber-900"
        }`}
      >
        {overview.storage === "supabase" ? (
          <p>
            <strong>Persistencia en Supabase.</strong> La cola se guarda en{" "}
            <code>public.social_queue</code>; las instancias comparten estados,
            cupos y reintentos.
          </p>
        ) : (
          <p>
            <strong>Respaldo local.</strong> La cola se guarda en{" "}
            <code>data/social-queue.json</code> (en Vercel, en{" "}
            <code>/tmp</code>, que no es persistente entre instancias). Ejecutá{" "}
            <code>supabase/setup.sql</code> para crear{" "}
            <code>public.social_queue</code> y compartir la cola en producción.
          </p>
        )}
      </div>

      <div className="mt-6 flex flex-wrap gap-x-6 gap-y-1 text-[11px] text-zinc-500">
        <span>
          <strong className="uppercase tracking-[0.1em] text-zinc-400">
            Notas en cola:
          </strong>{" "}
          {overview.queueTotal}
        </span>
        <span>
          <strong className="uppercase tracking-[0.1em] text-zinc-400">
            Máximo por pasada:
          </strong>{" "}
          {overview.maxPerRun} por red
        </span>
        <span>
          <strong className="uppercase tracking-[0.1em] text-zinc-400">
            Planificador local:
          </strong>{" "}
          cada {overview.pollMinutes} min
        </span>
        <span>
          <strong className="uppercase tracking-[0.1em] text-zinc-400">
            Actualizado:
          </strong>{" "}
          {formatQueueDate(overview.generatedAt)}
        </span>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ChannelCard
          channel="x"
          summary={overview.x}
          envVars="X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_TOKEN_SECRET (o X_OAUTH2_ACCESS_TOKEN)"
          nowMs={nowMs}
        />
        <ChannelCard
          channel="ig"
          summary={overview.ig}
          envVars="INSTAGRAM_USER_ID, INSTAGRAM_ACCESS_TOKEN"
          nowMs={nowMs}
        />
      </div>

      <section
        aria-labelledby="cola-de-redes"
        className="mt-8 border border-rule bg-white shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-4">
          <h2
            id="cola-de-redes"
            className="font-serif text-xl font-bold text-ink"
          >
            Notas en la cola
          </h2>
          <p className="text-[10px] text-zinc-500">
            Orden de salida: principales → último momento activo → más recientes.
            Deduplicadas por nota, slug, URL y título normalizado.
          </p>
        </div>

        {overview.items.length === 0 ? (
          <p className="px-5 py-8 text-sm leading-relaxed text-zinc-600">
            Todavía no hay notas en la cola. Se registran automáticamente al
            crear, editar o cambiar la visibilidad de una noticia.
          </p>
        ) : (
          <ul className="divide-y divide-rule">
            {overview.items.map((item) => (
              <QueueItemRow key={item.id} item={item} />
            ))}
          </ul>
        )}
      </section>

      <p className="mt-6 text-[11px] leading-relaxed text-zinc-500">
        Endpoint de cron: <code>GET /api/cron/social</code> con{" "}
        <code>Authorization: Bearer &lt;CRON_SECRET&gt;</code>. Acepta{" "}
        <code>?dryRun=1</code> y <code>?channel=x|ig</code>. También se procesa
        la cola después de la edición diaria y del cierre, y en cada guardado
        de noticia.
      </p>
    </>
  );
}

export default function RedesPage({ searchParams }: RedesPageProps) {
  return (
    <Suspense fallback={<RedesSkeleton />}>
      <RedesContent searchParams={searchParams} />
    </Suspense>
  );
}
