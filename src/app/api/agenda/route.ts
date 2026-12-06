import { connection } from "next/server";
import { getSportsAgenda } from "@/lib/sports-agenda";

export async function GET() {
  await connection();

  const agenda = await getSportsAgenda();
  const live = agenda.matches.some((match) => match.status === "in");

  return Response.json(agenda, {
    headers: {
      "Cache-Control": live
        ? "public, max-age=30, s-maxage=30, stale-while-revalidate=60"
        : "public, max-age=300, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
