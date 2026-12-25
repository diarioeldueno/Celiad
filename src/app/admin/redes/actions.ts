"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import {
  processSocialQueue,
  type SocialQueueRunReport,
} from "@/lib/social-processor";
import {
  requeueSocialQueue,
  type SocialChannel,
  type SocialRequeueTarget,
} from "@/lib/social-queue";
import { triggerSocialQueueProcessing } from "@/lib/social-trigger";

function parseChannel(value: FormDataEntryValue | null): SocialChannel | null {
  return value === "x" || value === "ig" ? value : null;
}

function countActions(
  report: SocialQueueRunReport,
  channel: "x" | "ig",
  action: "published" | "failed" | "skipped" | "would_publish",
) {
  return report[channel].items.filter((item) => item.action === action)
    .length;
}

function summarizeReport(report: SocialQueueRunReport) {
  const parts: string[] = [];

  for (const [label, channel] of [
    ["X", "x"],
    ["Instagram", "ig"],
  ] as const) {
    const run = report[channel];
    const published = countActions(report, channel, "published");
    const wouldPublish = countActions(report, channel, "would_publish");
    const failed = countActions(report, channel, "failed");
    const skipped =
      countActions(report, channel, "skipped") +
      (run.skippedUnconfigured ?? 0);

    const segments = [
      wouldPublish > 0
        ? `${wouldPublish} para publicar`
        : null,
      published > 0 ? `${published} publicada${published === 1 ? "" : "s"}` : null,
      failed > 0 ? `${failed} fallida${failed === 1 ? "" : "s"}` : null,
      skipped > 0 ? `${skipped} omitida${skipped === 1 ? "" : "s"}` : null,
    ].filter(Boolean);

    if (segments.length > 0) {
      parts.push(`${label}: ${segments.join(", ")}`);
    } else if (run.message) {
      parts.push(`${label}: ${run.message}`);
    }
  }

  return parts.join(" · ").slice(0, 300);
}

export async function processSocialQueueAction(formData: FormData) {
  await requireAdmin();

  const dryRun = String(formData.get("mode") ?? "") === "dry";
  const channel = parseChannel(formData.get("channel"));
  const channels = channel ? [channel] : undefined;

  let report: SocialQueueRunReport;
  try {
    report = await processSocialQueue({ dryRun, channels });
  } catch (error) {
    console.error("[redes] No se pudo procesar la cola desde el panel.", error);
    redirect("/admin/redes?error=proceso");
  }

  revalidatePath("/admin/redes");

  const query = new URLSearchParams();
  query.set(dryRun ? "simulado" : "procesado", "1");
  const summary = summarizeReport(report);
  if (summary) query.set("resumen", summary);

  redirect(`/admin/redes?${query.toString()}`);
}

export async function requeueSocialQueueAction(formData: FormData) {
  await requireAdmin();

  const channel = parseChannel(formData.get("channel"));
  const channels: SocialChannel[] = channel ? [channel] : ["x", "ig"];
  const targetValue = String(formData.get("target") ?? "failed");
  const target: SocialRequeueTarget =
    targetValue === "skipped" || targetValue === "both"
      ? targetValue
      : "failed";

  let count = 0;
  try {
    count = await requeueSocialQueue({ channels, target });
  } catch (error) {
    console.error("[redes] No se pudo reencolar desde el panel.", error);
    redirect("/admin/redes?error=reencolar");
  }

  revalidatePath("/admin/redes");
  if (count > 0) triggerSocialQueueProcessing("panel");

  redirect(`/admin/redes?reencolado=${count}`);
}
