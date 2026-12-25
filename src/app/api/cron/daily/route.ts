import { after, connection } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { runDailyEdition } from "@/lib/daily-edition";
import { processSocialQueue } from "@/lib/social-processor";

export const maxDuration = 300;

async function handle(request: Request, mode: "refresh" | "close") {
  await connection();

  if (!isCronAuthorized(request)) {
    return Response.json({ error: "No autorizado." }, { status: 401 });
  }

  const url = new URL(request.url);
  const dryRun = url.searchParams.get("dryRun") === "1";

  after(async () => {
    try {
      await runDailyEdition({ mode, dryRun });
    } catch (error) {
      console.error("[edición diaria]", error);
    }

    try {
      await processSocialQueue();
    } catch (error) {
      console.error("[redes] No se pudo procesar la cola tras la edición.", error);
    }
  });

  return Response.json(
    { ok: true, status: "started", mode, dryRun },
    { status: 202 }
  );
}

export async function GET(request: Request) {
  return handle(request, "refresh");
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("mode") === "close" ? "close" : "refresh";
  return handle(request, mode);
}