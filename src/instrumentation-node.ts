import { AR_TIME_ZONE } from "./lib/format";

/**
 * Planificador local de la edición diaria.
 *
 * No reemplaza a los cron de producción: es el mecanismo para que una
 * instalación con `next start` publique y complete secciones sin intervención
 * manual. Corre cada 60 minutos, con un límite de notas por pasada, y a partir
 * de las 22 (hora argentina) entra en modo cierre para usar la ventana de 12
 * horas solo si falta completar alguna sección.
 */

type SchedulerState = {
  started: boolean;
  running: boolean;
  timer: NodeJS.Timeout | null;
  startupTimer: NodeJS.Timeout | null;
  lastRunAt: string | null;
  lastResult: string | null;
  runs: number;
};

const GLOBAL_KEY = "__celiadDailyScheduler";
const SOCIAL_GLOBAL_KEY = "__celiadSocialScheduler";
const DEFAULT_INTERVAL_MINUTES = 60;
const DEFAULT_SOCIAL_POLL_MINUTES = 5;
const STARTUP_DELAY_MS = 45_000;
const SOCIAL_STARTUP_DELAY_MS = 25_000;

function state(): SchedulerState {
  const globalObject = globalThis as typeof globalThis & {
    [GLOBAL_KEY]?: SchedulerState;
  };

  if (!globalObject[GLOBAL_KEY]) {
    globalObject[GLOBAL_KEY] = {
      started: false,
      running: false,
      timer: null,
      startupTimer: null,
      lastRunAt: null,
      lastResult: null,
      runs: 0,
    };
  }

  return globalObject[GLOBAL_KEY];
}

function artHour(date = new Date()) {
  return Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: AR_TIME_ZONE,
    }).format(date),
  );
}

function intervalMs() {
  const configured = Number(process.env.DAILY_SCHEDULER_INTERVAL_MINUTES);
  const minutes =
    Number.isFinite(configured) && configured >= 10
      ? configured
      : DEFAULT_INTERVAL_MINUTES;

  return minutes * 60 * 1000;
}

function shouldStart() {
  if (process.env.DISABLE_DAILY_SCHEDULER === "1") return false;

  const forced = process.env.DAILY_SCHEDULER_ENABLED === "1";
  if (!forced && process.env.VERCEL === "1") return false;
  if (!forced && process.env.NODE_ENV !== "production") return false;

  return true;
}

async function runOnce() {
  const current = state();
  if (current.running) return;

  current.running = true;

  try {
    const { runDailyEdition } = await import("./lib/daily-edition");
    const hour = artHour();
    const mode = hour >= 22 ? "close" : "refresh";
    const report = await runDailyEdition({
      mode,
      timeBudgetMs: 240_000,
      ingestLimit: mode === "close" ? 6 : 4,
    });

    current.lastRunAt = report.finishedAt;
    current.lastResult = `${report.counts ? JSON.stringify(report.counts) : "sin conteo"} · faltan ${report.missingAfter.join(", ") || "nada"}`;
    current.runs += 1;

    console.log(
      `[edición diaria] ${report.mode} ${report.dateKey}: ` +
        `${report.ingest?.created ?? 0} por ingesta, ` +
        `${report.efemerides?.created ?? 0} efemérides, ` +
        `faltan: ${report.missingAfter.join(", ") || "nada"}`,
    );

    for (const line of report.notes) console.log(`[edición diaria] ${line}`);

    try {
      const { processSocialQueue } = await import("./lib/social-processor");
      await processSocialQueue();
    } catch (error) {
      console.warn("[redes] No se pudo procesar la cola tras la edición.", error);
    }
  } catch (error) {
    current.lastResult =
      error instanceof Error ? error.message : "Error desconocido";
    console.error("[edición diaria] La corrida falló:", error);
  } finally {
    current.running = false;
  }
}

export function startDailyScheduler() {
  if (!shouldStart()) return;

  const current = state();
  if (current.started) return;

  current.started = true;

  const schedule = () => {
    current.startupTimer = setTimeout(() => {
      void runOnce();
    }, STARTUP_DELAY_MS);

    current.startupTimer.unref?.();

    current.timer = setInterval(() => {
      void runOnce();
    }, intervalMs());

    current.timer.unref?.();
  };

  schedule();

  console.log(
    `[edición diaria] Planificador activo: cada ${Math.round(intervalMs() / 60_000)} minutos.`,
  );
}

/** Solo para pruebas y para el panel de administración. */
export function getDailySchedulerState() {
  const current = state();
  return {
    started: current.started,
    running: current.running,
    runs: current.runs,
    lastRunAt: current.lastRunAt,
    lastResult: current.lastResult,
  };
}

type SocialSchedulerState = {
  started: boolean;
  running: boolean;
  timer: NodeJS.Timeout | null;
  startupTimer: NodeJS.Timeout | null;
  lastRunAt: string | null;
  lastResult: string | null;
  runs: number;
};

function socialState(): SocialSchedulerState {
  const globalObject = globalThis as typeof globalThis & {
    [SOCIAL_GLOBAL_KEY]?: SocialSchedulerState;
  };

  if (!globalObject[SOCIAL_GLOBAL_KEY]) {
    globalObject[SOCIAL_GLOBAL_KEY] = {
      started: false,
      running: false,
      timer: null,
      startupTimer: null,
      lastRunAt: null,
      lastResult: null,
      runs: 0,
    };
  }

  return globalObject[SOCIAL_GLOBAL_KEY];
}

function socialShouldStart() {
  const queueSetting = process.env.SOCIAL_QUEUE_ENABLED?.trim().toLowerCase();
  if (queueSetting === "0" || queueSetting === "false" || queueSetting === "off") {
    return false;
  }
  if (process.env.DISABLE_DAILY_SCHEDULER === "1") return false;
  if (process.env.DISABLE_SOCIAL_SCHEDULER === "1") return false;

  const forced = process.env.SOCIAL_SCHEDULER_ENABLED === "1";
  if (!forced && process.env.VERCEL === "1") return false;
  if (!forced && process.env.NODE_ENV !== "production") return false;

  return true;
}

function socialPollMs() {
  const configured = Number(process.env.SOCIAL_SCHEDULER_POLL_MINUTES);
  const minutes =
    Number.isFinite(configured) && configured >= 1
      ? configured
      : DEFAULT_SOCIAL_POLL_MINUTES;

  return minutes * 60 * 1000;
}

async function runSocialOnce() {
  const current = socialState();
  if (current.running) return;

  current.running = true;

  try {
    const { processSocialQueue } = await import("./lib/social-processor");
    const report = await processSocialQueue();
    current.lastRunAt = report.ranAt;
    current.lastResult = `X ${report.x.status} (${report.x.publishedToday}/${report.x.dailyLimit}) · IG ${report.ig.status} (${report.ig.publishedToday}/${report.ig.dailyLimit})`;
    current.runs += 1;

    const processedX = report.x.items.length + (report.x.skippedUnconfigured ?? 0);
    const processedIg = report.ig.items.length + (report.ig.skippedUnconfigured ?? 0);
    if (processedX > 0 || processedIg > 0) {
      console.log(
        `[redes] Cola: X ${report.x.status}, IG ${report.ig.status}. ` +
          `${report.x.message ?? ""} ${report.ig.message ?? ""}`.trim(),
      );
    }
  } catch (error) {
    current.lastResult =
      error instanceof Error ? error.message : "Error desconocido";
    console.error("[redes] La pasada del planificador social falló:", error);
  } finally {
    current.running = false;
  }
}

/**
 * Planificador local de la cola de redes. En Vercel lo ideal es el cron
 * `/api/cron/social`; esto permite que `next start` drene la cola cada pocos
 * minutos sin intervención manual.
 */
export function startSocialScheduler() {
  if (!socialShouldStart()) return;

  const current = socialState();
  if (current.started) return;

  current.started = true;

  current.startupTimer = setTimeout(() => {
    void runSocialOnce();
  }, SOCIAL_STARTUP_DELAY_MS);
  current.startupTimer.unref?.();

  current.timer = setInterval(() => {
    void runSocialOnce();
  }, socialPollMs());
  current.timer.unref?.();

  console.log(
    `[redes] Planificador social activo: cada ${Math.round(socialPollMs() / 60_000)} minutos.`,
  );
}

/** Solo para pruebas y para el panel de administración. */
export function getSocialSchedulerState() {
  const current = socialState();
  return {
    started: current.started,
    running: current.running,
    runs: current.runs,
    lastRunAt: current.lastRunAt,
    lastResult: current.lastResult,
  };
}
