import { connection } from "next/server";
import { AR_TIME_ZONE } from "@/lib/format";

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export async function TodayDate() {
  await connection();

  const now = new Date();
  const longDate = capitalize(
    new Intl.DateTimeFormat("es-AR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: AR_TIME_ZONE,
    })
      .format(now)
      .replace(",", ""),
  );
  const shortDate = capitalize(
    new Intl.DateTimeFormat("es-AR", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: AR_TIME_ZONE,
    })
      .format(now)
      .replace(",", ""),
  );
  const isoDate = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: AR_TIME_ZONE,
  }).format(now);

  return (
    <>
      <time dateTime={isoDate} className="hidden sm:inline">
        {longDate}
      </time>
      <time dateTime={isoDate} className="sm:hidden">
        {shortDate}
      </time>
    </>
  );
}
