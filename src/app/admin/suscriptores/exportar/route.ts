import { getDateKey } from "@/lib/format";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getSubscribers } from "@/lib/subscribers";

function escapeCsvValue(value: string) {
  // Evita que una planilla interprete el contenido como fórmula.
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return new Response("No autorizado", {
      status: 401,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const subscribers = await getSubscribers();
  const rows = [
    ["id", "email", "origen", "alta"],
    ...subscribers.map((subscriber) => [
      subscriber.id,
      subscriber.email,
      subscriber.source,
      subscriber.createdAt,
    ]),
  ];
  const csv = rows
    .map((row) => row.map((value) => escapeCsvValue(value)).join(","))
    .join("\r\n");
  const filename = `celiad-suscriptores-${getDateKey(new Date())}.csv`;

  return new Response(`\uFEFF${csv}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
