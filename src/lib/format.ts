import { getArticlePlainText } from "./news-content";

export const AR_TIME_ZONE = "America/Argentina/Buenos_Aires";

function toDate(value: string | Date) {
  return value instanceof Date ? value : new Date(value);
}

function isValidDate(date: Date) {
  return !Number.isNaN(date.getTime());
}

const AR_UTC_OFFSET_MS = 3 * 60 * 60 * 1000;

function padTwo(value: number) {
  return String(value).padStart(2, "0");
}

/**
 * Fecha ISO 8601 en horario de Argentina (UTC-3) con el desfasaje explícito:
 * `2026-12-01T14:10:00-03:00`. La usan JSON-LD, Open Graph, `<time>` y los
 * feeds para no depender de la zona horaria del servidor.
 */
export function toArgentinaIso(value: string | Date) {
  const date = toDate(value);
  if (!isValidDate(date)) return "";

  const shifted = new Date(date.getTime() - AR_UTC_OFFSET_MS);
  const year = String(shifted.getUTCFullYear()).padStart(4, "0");
  const month = padTwo(shifted.getUTCMonth() + 1);
  const day = padTwo(shifted.getUTCDate());
  const hours = padTwo(shifted.getUTCHours());
  const minutes = padTwo(shifted.getUTCMinutes());
  const seconds = padTwo(shifted.getUTCSeconds());

  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}-03:00`;
}

export function formatArticleDate(value: string) {
  const date = toDate(value);
  if (!isValidDate(date)) return "Fecha a confirmar";

  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: AR_TIME_ZONE,
  }).format(date);
}

export function formatShortDate(value: string) {
  const date = toDate(value);
  if (!isValidDate(date)) return "Sin fecha";

  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: AR_TIME_ZONE,
  }).format(date);
}

export function formatTime(value: string) {
  const date = toDate(value);
  if (!isValidDate(date)) return "--:--";

  return new Intl.DateTimeFormat("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: AR_TIME_ZONE,
  }).format(date);
}

export function formatLongDate(value: string | Date) {
  const date = toDate(value);
  if (!isValidDate(date)) return "Fecha a confirmar";

  const formatted = new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: AR_TIME_ZONE,
  }).format(date);

  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

/** Clave estable por día en horario argentino, por ejemplo 2026-12-01. */
export function getDateKey(value: string | Date) {
  const date = toDate(value);
  if (!isValidDate(date)) return "sin-fecha";

  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: AR_TIME_ZONE,
  }).format(date);
}

export function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function getReadingMinutes(body: string) {
  const words = getArticlePlainText(body)
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean).length;

  return Math.max(1, Math.ceil(words / 200));
}

export function getReadingTime(body: string) {
  return `${getReadingMinutes(body)} min de lectura`;
}

export function getParagraphs(body: string) {
  return body
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

export function toDateTimeLocalValue(value: string | Date) {
  const date = toDate(value);
  if (!isValidDate(date)) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: AR_TIME_ZONE,
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );

  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
}

export function fromDateTimeLocalValue(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(value)) return null;

  const hasSeconds = value.length > 16;
  const date = new Date(`${value}${hasSeconds ? "" : ":00"}-03:00`);
  return isValidDate(date) ? date.toISOString() : null;
}

export function getNowForDateTimeLocal() {
  return toDateTimeLocalValue(new Date());
}
