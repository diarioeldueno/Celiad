import { isAdminAuthenticated } from "@/lib/admin-auth";
import { ingestNews } from "@/lib/news-ingest";

export const maxDuration = 300;

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return Response.json(
      { error: "No autorizado. VolvÃ© a iniciar sesiÃ³n en el panel." },
      { status: 401 },
    );
  }

  let limit = 2;

  try {
    const payload = (await request.json()) as { limit?: unknown };
    if (typeof payload.limit === "number" && Number.isFinite(payload.limit)) {
      limit = payload.limit;
    }
  } catch {
    // Sin cuerpo se usa el lÃ­mite recomendado.
  }

  try {
    const report = await ingestNews({ limit });
    return Response.json(report);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "No se pudo completar la ingesta.";

    return Response.json({ error: message }, { status: 502 });
  }
}
