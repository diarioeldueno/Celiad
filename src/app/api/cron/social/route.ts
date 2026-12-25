import { connection } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { processSocialQueue } from "@/lib/social-processor";
import type { SocialChannel } from "@/lib/social-queue";

export const maxDuration = 300;

function parseChannels(value: string | null): SocialChannel[] | undefined {
  if (value === "x") return ["x"];
  if (value === "ig") return ["ig"];
  return undefined;
}

async function handle(request: Request) {
  await connection();

  if (!isCronAuthorized(request)) {
    return Response.json({ error: "No autorizado." }, { status: 401 });
  }

  const url = new URL(request.url);
  const dryRun = url.searchParams.get("dryRun") === "1";
  const channels = parseChannels(url.searchParams.get("channel"));

  try {
    const report = await processSocialQueue({ dryRun, channels });
    return Response.json(report, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("[redes] Falló la ruta cron social.", error);
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "No se pudo procesar la cola de redes.",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}
