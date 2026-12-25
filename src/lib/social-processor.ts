import { getDateKey } from "./format";
import { isRealNewsImage } from "./news-image";
import { getNews } from "./news";
import type { NewsArticle } from "./news-types";
import {
  computeRetryDelayMs,
  getSocialQueueConfig,
  type SocialQueueConfig,
} from "./social-config";
import {
  publishToInstagram,
  publishToX,
  type SocialPublishOutcome,
} from "./social-publishers";
import {
  claimSocialQueueItem,
  isChannelClaimable,
  readSocialQueueStore,
  saveSocialQueueChannelState,
  skipAllSocialQueueChannel,
  skipSocialQueueChannel,
  type SocialChannel,
  type SocialChannelState,
  type SocialQueueItem,
  type SocialQueueStorageMode,
  type SocialStatus,
} from "./social-queue";

const CLAIM_LEASE_MS = 10 * 60 * 1000;
const BREAKING_WINDOW_MS = 24 * 60 * 60 * 1000;
const ALL_CHANNELS: SocialChannel[] = ["x", "ig"];

type ChannelRunConfig = {
  configured: boolean;
  minIntervalMinutes: number;
  minIntervalMs: number;
  maxPerDay: number;
  retryBaseMs: number;
  maxAttempts: number;
  maxRetryDelayMs: number;
};

export type SocialChannelCounts = Record<SocialStatus, number> & {
  total: number;
};

export type SocialChannelSummary = {
  channel: SocialChannel;
  configured: boolean;
  minIntervalMinutes: number;
  dailyLimit: number;
  publishedToday: number;
  remainingToday: number;
  lastPublishedAt: string | null;
  nextAllowedAt: string | null;
  counts: SocialChannelCounts;
};

export type SocialQueueItemRunResult = {
  id: string;
  slug: string;
  title: string;
  action: "published" | "failed" | "skipped" | "would_publish";
  attempts: number;
  error?: string;
  retryAt?: string | null;
};

export type SocialChannelRunStatus =
  | "disabled"
  | "unconfigured"
  | "blocked_interval"
  | "blocked_daily_limit"
  | "idle"
  | "processed"
  | "error";

export type SocialChannelRunReport = SocialChannelSummary & {
  status: SocialChannelRunStatus;
  skippedUnconfigured?: number;
  items: SocialQueueItemRunResult[];
  message?: string;
};

export type SocialQueueRunReport = {
  ok: boolean;
  ranAt: string;
  dryRun: boolean;
  storage: SocialQueueStorageMode;
  queueTotal: number;
  x: SocialChannelRunReport;
  ig: SocialChannelRunReport;
};

export type SocialQueueOverview = {
  generatedAt: string;
  storage: SocialQueueStorageMode;
  queueTotal: number;
  enabled: boolean;
  maxPerRun: number;
  pollMinutes: number;
  x: SocialChannelSummary;
  ig: SocialChannelSummary;
  items: SocialQueueItem[];
};

function isArticlePublicNow(article: NewsArticle) {
  return (
    (article.showOnHome || article.showInSection) &&
    isRealNewsImage(article.image)
  );
}

function isArticleBreakingNow(article: NewsArticle, nowMs: number) {
  if (!article.breaking || article.opinion) return false;
  const publishedAt = new Date(article.publishedAt).getTime();
  if (!Number.isFinite(publishedAt)) return false;
  const age = nowMs - publishedAt;
  return age >= 0 && age <= BREAKING_WINDOW_MS;
}

function emptyCounts(): SocialChannelCounts {
  return {
    pending: 0,
    published: 0,
    failed: 0,
    skipped: 0,
    total: 0,
  };
}

export function summarizeSocialChannel({
  channel,
  config,
  items,
  now,
}: {
  channel: SocialChannel;
  config: ChannelRunConfig;
  items: SocialQueueItem[];
  now: Date;
}): SocialChannelSummary {
  const counts = emptyCounts();
  const currentDateKey = getDateKey(now);
  let publishedToday = 0;
  let lastPublishedMs = 0;

  for (const item of items) {
    const state = item[channel];
    counts[state.status] += 1;
    counts.total += 1;

    if (state.publishedAt) {
      const publishedMs = new Date(state.publishedAt).getTime();
      if (!Number.isFinite(publishedMs)) continue;

      if (getDateKey(new Date(publishedMs)) === currentDateKey) {
        publishedToday += 1;
      }
      if (publishedMs > lastPublishedMs) {
        lastPublishedMs = publishedMs;
      }
    }
  }

  const lastPublishedAt =
    lastPublishedMs > 0 ? new Date(lastPublishedMs).toISOString() : null;
  const nextAllowedAt =
    lastPublishedAt && config.minIntervalMs > 0
      ? new Date(lastPublishedMs + config.minIntervalMs).toISOString()
      : null;

  return {
    channel,
    configured: config.configured,
    minIntervalMinutes: config.minIntervalMinutes,
    dailyLimit: config.maxPerDay,
    publishedToday,
    remainingToday: Math.max(0, config.maxPerDay - publishedToday),
    lastPublishedAt,
    nextAllowedAt,
    counts,
  };
}

function baseChannelReport({
  channel,
  config,
  items,
  now,
}: {
  channel: SocialChannel;
  config: ChannelRunConfig;
  items: SocialQueueItem[];
  now: Date;
}): SocialChannelRunReport {
  return {
    ...summarizeSocialChannel({ channel, config, items, now }),
    status: "idle",
    items: [],
  };
}

type Candidate = {
  item: SocialQueueItem;
  article: NewsArticle;
};

/**
 * Prioridad de salida: notas principales, luego último momento activo, luego
 * las más recientes. A igual fecha, mayor importancia y orden de encolado.
 */
export function sortSocialQueueCandidates(
  candidates: Candidate[],
  nowMs: number,
) {
  return [...candidates].sort((a, b) => {
    const aFeatured = Boolean(a.article.featured);
    const bFeatured = Boolean(b.article.featured);
    if (aFeatured !== bFeatured) return aFeatured ? -1 : 1;

    const aBreaking = isArticleBreakingNow(a.article, nowMs);
    const bBreaking = isArticleBreakingNow(b.article, nowMs);
    if (aBreaking !== bBreaking) return aBreaking ? -1 : 1;

    const aPublished = new Date(a.article.publishedAt).getTime();
    const bPublished = new Date(b.article.publishedAt).getTime();
    if (
      Number.isFinite(aPublished) &&
      Number.isFinite(bPublished) &&
      aPublished !== bPublished
    ) {
      return bPublished - aPublished;
    }

    const importanceDiff =
      (b.article.importanceScore ?? 0) - (a.article.importanceScore ?? 0);
    if (importanceDiff !== 0) return importanceDiff;

    const aCreated = new Date(a.item.createdAt).getTime();
    const bCreated = new Date(b.item.createdAt).getTime();
    if (Number.isFinite(aCreated) && Number.isFinite(bCreated)) {
      return aCreated - bCreated;
    }
    return 0;
  });
}

async function publishItem({
  channel,
  article,
  state,
  config,
}: {
  channel: SocialChannel;
  article: NewsArticle;
  state: SocialChannelState;
  config: SocialQueueConfig;
}): Promise<SocialPublishOutcome> {
  if (channel === "x") {
    return publishToX({ article, config: config.x });
  }

  return publishToInstagram({
    article,
    config: config.ig,
    existingPostMediaId: state.externalId,
  });
}

async function runChannel({
  channel,
  channelConfig,
  items,
  articlesById,
  now,
  config,
  dryRun,
  selected,
}: {
  channel: SocialChannel;
  channelConfig: ChannelRunConfig;
  items: SocialQueueItem[];
  articlesById: Map<string, NewsArticle>;
  now: Date;
  config: SocialQueueConfig;
  dryRun: boolean;
  selected: boolean;
}): Promise<SocialChannelRunReport> {
  const nowMs = now.getTime();
  const report = baseChannelReport({
    channel,
    config: channelConfig,
    items,
    now,
  });

  if (!selected) {
    report.message = "Red no incluida en esta ejecución.";
    return report;
  }

  if (!channelConfig.configured) {
    report.status = "unconfigured";
    if (dryRun) {
      report.message = "Sin credenciales configuradas para esta red.";
      return report;
    }

    const skipped = await skipAllSocialQueueChannel({
      channel,
      reason: "config_missing",
    });
    report.skippedUnconfigured = skipped;
    report.message =
      skipped > 0
        ? `${skipped} ${skipped === 1 ? "ítem quedó" : "ítems quedaron"} como skipped (config_missing).`
        : "Sin credenciales configuradas para esta red.";
    return report;
  }

  if (report.publishedToday >= channelConfig.maxPerDay) {
    report.status = "blocked_daily_limit";
    report.message = `Cupo diario alcanzado (${report.publishedToday}/${channelConfig.maxPerDay}).`;
    return report;
  }

  if (report.nextAllowedAt && new Date(report.nextAllowedAt).getTime() > nowMs) {
    report.status = "blocked_interval";
    report.message = `Próximo envío habilitado a las ${report.nextAllowedAt}.`;
    return report;
  }

  const candidates: Candidate[] = [];

  for (const item of items) {
    const state = item[channel];
    if (!isChannelClaimable(state, nowMs, channelConfig.maxAttempts)) continue;

    const article = articlesById.get(item.articleId);
    if (!article) {
      if (dryRun) {
        report.items.push({
          id: item.id,
          slug: item.slug,
          title: item.title,
          action: "skipped",
          attempts: state.attempts,
          error: "article_missing",
        });
        continue;
      }

      const skipped = await skipSocialQueueChannel({
        id: item.id,
        channel,
        reason: "article_missing",
      });
      if (skipped) {
        report.items.push({
          id: item.id,
          slug: item.slug,
          title: item.title,
          action: "skipped",
          attempts: state.attempts,
          error: "article_missing",
        });
      }
      continue;
    }

    if (!isArticlePublicNow(article)) {
      if (dryRun) {
        report.items.push({
          id: item.id,
          slug: item.slug,
          title: item.title,
          action: "skipped",
          attempts: state.attempts,
          error: "not_public",
        });
        continue;
      }

      const skipped = await skipSocialQueueChannel({
        id: item.id,
        channel,
        reason: "not_public",
      });
      if (skipped) {
        report.items.push({
          id: item.id,
          slug: item.slug,
          title: item.title,
          action: "skipped",
          attempts: state.attempts,
          error: "not_public",
        });
      }
      continue;
    }

    candidates.push({ item, article });
  }

  const sorted = sortSocialQueueCandidates(candidates, nowMs);
  let attemptsThisRun = 0;
  let publishedToday = report.publishedToday;
  let lastPublishedMs = report.lastPublishedAt
    ? new Date(report.lastPublishedAt).getTime()
    : 0;

  if (sorted.length === 0) {
    report.status = report.items.length > 0 ? "processed" : "idle";
    if (report.items.length > 0) {
      report.message = `${report.items.length} ${report.items.length === 1 ? "ítem omitido" : "ítems omitidos"} por estado de la nota.`;
    }
    return report;
  }

  for (const candidate of sorted) {
    if (attemptsThisRun >= config.maxPerRun) break;
    if (publishedToday >= channelConfig.maxPerDay) break;

    if (
      lastPublishedMs > 0 &&
      channelConfig.minIntervalMs > 0 &&
      nowMs < lastPublishedMs + channelConfig.minIntervalMs
    ) {
      break;
    }

    if (dryRun) {
      report.items.push({
        id: candidate.item.id,
        slug: candidate.item.slug,
        title: candidate.item.title,
        action: "would_publish",
        attempts: candidate.item[channel].attempts,
      });
      attemptsThisRun += 1;
      // Simula el cupo consumido para no anunciar más ítems de los que
      // entrarían en el cupo diario restante.
      publishedToday += 1;
      if (channelConfig.minIntervalMs > 0) break;
      continue;
    }

    const claimed = await claimSocialQueueItem({
      id: candidate.item.id,
      channel,
      nowMs,
      leaseMs: CLAIM_LEASE_MS,
      maxAttempts: channelConfig.maxAttempts,
    });
    if (!claimed) continue;

    attemptsThisRun += 1;
    const state = claimed[channel];
    const attempts = state.attempts;
    const outcome = await publishItem({
      channel,
      article: candidate.article,
      state,
      config,
    });

    if (outcome.status === "published") {
      const nextState: SocialChannelState = {
        ...state,
        status: "published",
        attempts,
        nextAttemptAt: null,
        lastError: null,
        publishedAt: new Date(nowMs).toISOString(),
        externalId: outcome.externalId ?? state.externalId,
        secondaryExternalId:
          channel === "ig"
            ? outcome.secondaryExternalId ?? state.secondaryExternalId
            : null,
      };

      const saved = await saveSocialQueueChannelState({
        id: claimed.id,
        channel,
        state: nextState,
        expectedAttempts: attempts,
      });
      if (!saved) {
        console.warn(
          `[redes] No se pudo guardar el estado publicado de ${candidate.item.slug} (${channel}).`,
        );
      }

      publishedToday += 1;
      lastPublishedMs = nowMs;
      report.items.push({
        id: claimed.id,
        slug: claimed.slug,
        title: claimed.title,
        action: "published",
        attempts,
      });

      if (channelConfig.minIntervalMs > 0) break;
      continue;
    }

    const canRetry =
      outcome.retryable && attempts < channelConfig.maxAttempts;
    const retryDelayMs = canRetry
      ? computeRetryDelayMs({
          attempt: attempts,
          baseMs: channelConfig.retryBaseMs,
          retryAfterMs: outcome.retryAfterMs,
          maxDelayMs: channelConfig.maxRetryDelayMs,
        })
      : null;
    const nextAttemptAt =
      retryDelayMs !== null
        ? new Date(nowMs + retryDelayMs).toISOString()
        : null;
    const failedState: SocialChannelState = {
      ...state,
      status: "failed",
      attempts,
      nextAttemptAt,
      lastError:
        canRetry
          ? outcome.message
          : outcome.retryable
            ? `${outcome.message} (máximo de intentos alcanzado)`
            : outcome.message,
      externalId: outcome.partialExternalId ?? state.externalId,
      secondaryExternalId: state.secondaryExternalId,
      publishedAt: state.publishedAt,
    };

    const saved = await saveSocialQueueChannelState({
      id: claimed.id,
      channel,
      state: failedState,
      expectedAttempts: attempts,
    });
    if (!saved) {
      console.warn(
        `[redes] No se pudo guardar el estado fallido de ${candidate.item.slug} (${channel}).`,
      );
    }

    report.items.push({
      id: claimed.id,
      slug: claimed.slug,
      title: claimed.title,
      action: "failed",
      attempts,
      error: failedState.lastError ?? outcome.message,
      retryAt: nextAttemptAt,
    });
  }

  report.status = "processed";
  if (report.items.length === 0) {
    report.message = "No había ítems vencidos para procesar.";
    report.status = "idle";
  } else {
    const publishedCount = report.items.filter(
      (item) => item.action === "published",
    ).length;
    const failedCount = report.items.filter(
      (item) => item.action === "failed",
    ).length;
    const skippedCount = report.items.filter(
      (item) => item.action === "skipped",
    ).length;
    const parts = [
      `${publishedCount} publicadas`,
      `${failedCount} fallidas`,
      `${skippedCount} omitidas`,
    ];
    report.message = parts.join(" · ");
  }

  return report;
}

function disabledReport({
  channel,
  config,
  items,
  now,
}: {
  channel: SocialChannel;
  config: ChannelRunConfig;
  items: SocialQueueItem[];
  now: Date;
}): SocialChannelRunReport {
  const report = baseChannelReport({ channel, config, items, now });
  report.status = "disabled";
  report.message = "Cola de redes deshabilitada (SOCIAL_QUEUE_ENABLED=0).";
  return report;
}

/**
 * Ejecuta una pasada del planificador. Cada red se evalúa por separado:
 * cupo diario, intervalo mínimo, estado y backoff son independientes. Ante un
 * error transitorio (429, 5xx, red) el ítem queda `failed` con backoff
 * exponencial y el resto del pipeline sigue con los demás ítems.
 */
export async function processSocialQueue(
  options: {
    dryRun?: boolean;
    now?: Date;
    channels?: SocialChannel[];
  } = {},
): Promise<SocialQueueRunReport> {
  const config = getSocialQueueConfig();
  const now = options.now ?? new Date();
  const dryRun = Boolean(options.dryRun);
  const selectedChannels = options.channels ?? ALL_CHANNELS;
  const initialStore = await readSocialQueueStore();
  const initialItems = initialStore.items;

  let articles: NewsArticle[] = [];
  try {
    articles = await getNews();
  } catch (error) {
    console.warn(
      "[redes] No se pudieron leer las noticias para procesar la cola.",
      error instanceof Error ? error.message : error,
    );
  }
  const articlesById = new Map(articles.map((article) => [article.id, article]));

  if (!config.enabled) {
    return {
      ok: true,
      ranAt: now.toISOString(),
      dryRun,
      storage: initialStore.mode,
      queueTotal: initialItems.length,
      x: disabledReport({
        channel: "x",
        config: config.x,
        items: initialItems,
        now,
      }),
      ig: disabledReport({
        channel: "ig",
        config: config.ig,
        items: initialItems,
        now,
      }),
    };
  }

  const runOne = async (channel: SocialChannel) => {
    const channelConfig = channel === "x" ? config.x : config.ig;
    try {
      return await runChannel({
        channel,
        channelConfig,
        items: initialItems,
        articlesById,
        now,
        config,
        dryRun,
        selected: selectedChannels.includes(channel),
      });
    } catch (error) {
      const report = baseChannelReport({
        channel,
        config: channelConfig,
        items: initialItems,
        now,
      });
      report.status = "error";
      report.message =
        error instanceof Error ? error.message : "Error desconocido.";
      console.error(`[redes] Falló la pasada de ${channel}:`, error);
      return report;
    }
  };

  const xRun = await runOne("x");
  const igRun = await runOne("ig");

  const finalStore = dryRun ? initialStore : await readSocialQueueStore();
  const finalItems = finalStore.items;

  const withFinalMetrics = (
    run: SocialChannelRunReport,
    channel: SocialChannel,
  ): SocialChannelRunReport => {
    const channelConfig = channel === "x" ? config.x : config.ig;
    const summary = summarizeSocialChannel({
      channel,
      config: channelConfig,
      items: finalItems,
      now,
    });

    return {
      ...summary,
      status: run.status,
      skippedUnconfigured: run.skippedUnconfigured,
      items: run.items,
      message: run.message,
    };
  };

  const x = withFinalMetrics(xRun, "x");
  const ig = withFinalMetrics(igRun, "ig");

  return {
    ok: x.status !== "error" && ig.status !== "error",
    ranAt: now.toISOString(),
    dryRun,
    storage: finalStore.mode,
    queueTotal: finalItems.length,
    x,
    ig,
  };
}

/** Datos para el panel de administración de la cola. */
export async function getSocialQueueOverview(
  now = new Date(),
): Promise<SocialQueueOverview> {
  const config = getSocialQueueConfig();
  const store = await readSocialQueueStore();

  return {
    generatedAt: now.toISOString(),
    storage: store.mode,
    queueTotal: store.items.length,
    enabled: config.enabled,
    maxPerRun: config.maxPerRun,
    pollMinutes: config.pollMinutes,
    x: summarizeSocialChannel({
      channel: "x",
      config: config.x,
      items: store.items,
      now,
    }),
    ig: summarizeSocialChannel({
      channel: "ig",
      config: config.ig,
      items: store.items,
      now,
    }),
    items: [...store.items].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    ),
  };
}
