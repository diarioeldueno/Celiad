import { connection } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { runDailyEdition } from "@/lib/daily-edition";

export const maxDuration = 300;

async function handle(request: Request, mode: "refresh" | "close") {
  await connection();

  if (!isCronAuthorized(request)) {
    return Response.json({ error: "No autorizado." }, { status: 401 });
  }

  const url = new URL(request.url);
  const dryRun = url.searchParams.get("dryRun") === "1";

  try {
    const report = await runDailyEdition({ mode, dryRun });
    return Response.json(report);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "No se pudo completar la edición diaria.";

    console.error("[edición diaria]", error);
    return Response.json({ error: message }, { status: 502 });
  }
}

export async function GET(request: Request) {
  return handle(request, "refresh");
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("mode") === "close" ? "close" : "refresh";
  return handle(request, mode);
}
