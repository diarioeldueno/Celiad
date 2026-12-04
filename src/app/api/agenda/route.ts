import { connection } from "next/server";
import { getSportsAgenda } from "@/lib/sports-agenda";

export async function GET() {
  await connection();

  const agenda = await getSportsAgenda();

  return Response.json(agenda, {
    headers: {
      "Cache-Control":
        "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
