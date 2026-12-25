import { after } from "next/server";
import { isSocialQueueEnabled } from "./social-config";
import { processSocialQueue } from "./social-processor";
import type { SocialChannelRunReport } from "./social-processor";

const GLOBAL_KEY = "__celiadSocialQueueChain";

type ChainState = {
  tail: Promise<void>;
};

function chainState(): ChainState {
  const globalObject = globalThis as typeof globalThis & {
    [GLOBAL_KEY]?: ChainState;
  };

  if (!globalObject[GLOBAL_KEY]) {
    globalObject[GLOBAL_KEY] = { tail: Promise.resolve() };
  }

  return globalObject[GLOBAL_KEY];
}

function enqueueTask(task: () => Promise<void>) {
  const current = chainState();
  const run = current.tail.then(task, task);
  current.tail = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function summarizeChannel(report: SocialChannelRunReport, label: string) {
  if (report.items.length === 0 && !report.skippedUnconfigured) return null;
  const published = report.items.filter(
    (item) => item.action === "published",
  ).length;
  const failed = report.items.filter((item) => item.action === "failed").length;
  const skipped =
    report.items.filter((item) => item.action === "skipped").length +
    (report.skippedUnconfigured ?? 0);
  const parts = [
    published > 0 ? `${published} publicadas` : null,
    failed > 0 ? `${failed} fallidas` : null,
    skipped > 0 ? `${skipped} omitidas` : null,
  ].filter(Boolean);

  return parts.length > 0 ? `${label}: ${parts.join(", ")}` : null;
}

function logReport(reason: string, report: Awaited<ReturnType<typeof processSocialQueue>>) {
  const parts = [
    summarizeChannel(report.x, "X"),
    summarizeChannel(report.ig, "Instagram"),
  ].filter(Boolean);

  if (parts.length > 0) {
    console.log(`[redes] Cola procesada (${reason}) · ${parts.join(" · ")}`);
  }
}

/**
 * Dispara una pasada de la cola después de responder (o en segundo plano si
 * no hay contexto de request, como el planificador local). Las llamadas se
 * encadenan en el proceso para no pisarse entre sí; en serverless el lease de
 * cada ítem evita duplicados entre instancias.
 */
export function triggerSocialQueueProcessing(reason = "hook") {
  if (!isSocialQueueEnabled()) return;

  const task = async () => {
    try {
      const report = await processSocialQueue();
      logReport(reason, report);
    } catch (error) {
      console.error(`[redes] No se pudo procesar la cola (${reason}):`, error);
    }
  };

  try {
    after(async () => {
      await enqueueTask(task);
    });
  } catch {
    void enqueueTask(task);
  }
}
