import { after, connection } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { runDailyEdition } from "@/lib/daily-edition";
import { processSocialQueue } from "@/lib/social-processor";

export const maxDuration = 300;

async function handle(request: Request) {
  await connection();

  if (!isCronAuthorized(request)) {
    return Response.json({ error: "No autorizado." }, { status: 401 });
  }

  const url = new URL(request.url);
  const dryRun = url.searchParams.get("dryRun") === "1";

  after(async () => {
    try {
      await runDailyEdition({ mode: "close", dryRun });
    } catch (error) {
      console.error("[cierre diario]", error);
    }

    try {
      await processSocialQueue();
    } catch (error) {
      console.error("[redes] No se pudo procesar la cola tras el cierre.", error);
    }
  });

  return Response.json(
    { ok: true, status: "started", mode: "close", dryRun },
    { status: 202 }
  );
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}