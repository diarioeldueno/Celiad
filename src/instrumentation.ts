/**
 * Arranque del planificador de la edición diaria.
 *
 * Se activa en producción local (`next start`). En Vercel lo ideal es usar los
 * cron de `vercel.json`; si se quiere probar el planificador ahí, se puede
 * definir `DAILY_SCHEDULER_ENABLED=1`.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;

  const { startDailyScheduler, startSocialScheduler } = await import(
    "./instrumentation-node"
  );
  startDailyScheduler();
  startSocialScheduler();
}
