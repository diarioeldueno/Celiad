import { connection } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { runDailyEdition } from "@/lib/daily-edition";

export const maxDuration = 300;

async function handle(request: Request) {
  await connection();

  if (!isCronAuthorized(request)) {
    return Response.json({ error: "No autorizado." }, { status: 401 });
  }

  const url = new URL(request.url);
  const dryRun = url.searchParams.get("dryRun") === "1";

  try {
    const report = await runDailyEdition({ mode: "close", dryRun });
    return Response.json(report);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "No se pudo completar el cierre diario.";

    console.error("[cierre diario]", error);
    return Response.json({ error: message }, { status: 502 });
  }
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}
