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
const DEFAULT_INTERVAL_MINUTES = 60;
const STARTUP_DELAY_MS = 45_000;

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
