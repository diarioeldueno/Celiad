/**
 * Migra las noticias y los suscriptores locales a Supabase.
 *
 * Uso:
 *   1. Ejecutá supabase/setup.sql en el SQL Editor de Supabase.
 *   2. Agregá SUPABASE_SERVICE_ROLE_KEY en .env.local.
 *   3. Ejecutá: npm run migrate:supabase
 *
 * Reglas:
 *   - Si la tabla noticias ya tiene filas, no toca nada.
 *   - Si la tabla suscriptores ya tiene filas, no toca nada.
 *   - No borra ni reemplaza datos existentes en Supabase.
 */

import { promises as fs } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const NEWS_FILE = path.join(ROOT, "data", "news.json");
const SUBSCRIBERS_FILE = path.join(ROOT, "data", "subscribers.json");

async function loadEnvFile() {
  const envPath = path.join(ROOT, ".env.local");

  let raw = "";
  try {
    raw = await fs.readFile(envPath, "utf8");
  } catch {
    return;
  }

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const index = trimmed.indexOf("=");
    if (index === -1) continue;

    const key = trimmed.slice(0, index).trim();
    let value = trimmed.slice(index + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (key && !process.env[key]) {
      process.env[key] = value;
    }
  }
}

function normalizeUrl(value) {
  return (value || "")
    .trim()
    .replace(/\/rest\/v1\/?$/i, "")
    .replace(/\/+$/, "");
}

function getConfig() {
  const url = normalizeUrl(process.env.NEXT_PUBLIC_SUPABASE_URL || "");
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    "";

  if (!url) {
    throw new Error(
      "Falta NEXT_PUBLIC_SUPABASE_URL en .env.local.",
    );
  }

  if (!key) {
    throw new Error(
      "Falta SUPABASE_SERVICE_ROLE_KEY en .env.local. Es necesaria para migrar sin exponer la base al navegador.",
    );
  }

  return { url, key };
}

async function readJson(file) {
  const raw = await fs.readFile(file, "utf8");
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed : [];
}

function createClient(config) {
  const headers = {
    apikey: config.key,
    Authorization: `Bearer ${config.key}`,
    "Content-Type": "application/json",
  };

  async function request(pathname, options = {}) {
    const response = await fetch(`${config.url}/rest/v1/${pathname}`, {
      ...options,
      headers: { ...headers, ...(options.headers || {}) },
    });

    const text = await response.text();
    let data = null;

    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }

    if (!response.ok) {
      const detail =
        data && typeof data === "object" && "message" in data
          ? data.message
          : typeof data === "string"
            ? data
            : response.statusText;

      throw new Error(`${response.status} ${detail}`);
    }

    return data;
  }

  return { request };
}

function assertTableReady(error) {
  const message = error instanceof Error ? error.message : String(error);

  if (/42501|permission denied/i.test(message)) {
    return new Error(
      `Supabase rechazó el acceso (${message}). Ejecutá supabase/setup.sql en el SQL Editor y revisá que la service_role key sea correcta.`,
    );
  }

  if (/PGRST205|Could not find the table|does not exist/i.test(message)) {
    return new Error(
      `No se encontró alguna de las tablas (${message}). Revisá que se llamen public.noticias y public.suscriptores.`,
    );
  }

  return error instanceof Error ? error : new Error(message);
}

async function migrateNews(client) {
  let existing;
  try {
    existing = await client.request("noticias?select=id&limit=1");
  } catch (error) {
    throw assertTableReady(error);
  }

  if (Array.isArray(existing) && existing.length > 0) {
    console.log("• noticias: ya tiene datos en Supabase, no se migra.");
    return 0;
  }

  let news;
  try {
    news = await readJson(NEWS_FILE);
  } catch {
    console.log("• noticias: no existe data/news.json, se omite.");
    return 0;
  }

  const rows = news.map((article) => ({
    titulo: article.title,
    bajada: article.excerpt,
    categoria: article.category,
    imagen: article.image,
    cuerpo: article.body,
    destacada: Boolean(article.featured),
    ultimo_momento: Boolean(article.breaking),
    creada_en: article.publishedAt,
  }));

  if (rows.length === 0) {
    console.log("• noticias: data/news.json está vacío.");
    return 0;
  }

  try {
    await client.request("noticias", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(rows),
    });
  } catch (error) {
    throw new Error(`No se pudieron migrar las noticias: ${error.message}`);
  }

  console.log(`✓ noticias: ${rows.length} notas migradas.`);
  return rows.length;
}

async function migrateSubscribers(client) {
  let existing;
  try {
    existing = await client.request("suscriptores?select=id&limit=1");
  } catch (error) {
    throw assertTableReady(error);
  }

  if (Array.isArray(existing) && existing.length > 0) {
    console.log(
      "• suscriptores: ya tiene datos en Supabase, no se migra.",
    );
    return 0;
  }

  let subscribers;
  try {
    subscribers = await readJson(SUBSCRIBERS_FILE);
  } catch {
    console.log("• suscriptores: no existe data/subscribers.json, se omite.");
    return 0;
  }

  const rows = subscribers
    .map((subscriber) => ({
      email: String(subscriber.email || "").trim().toLowerCase(),
      creado_en: subscriber.createdAt || new Date().toISOString(),
    }))
    .filter((subscriber) => subscriber.email);

  if (rows.length === 0) {
    console.log("• suscriptores: no hay correos para migrar.");
    return 0;
  }

  const inserted = [];

  for (const row of rows) {
    try {
      await client.request("suscriptores", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify(row),
      });
      inserted.push(row.email);
    } catch (error) {
      if (/23505|duplicate/i.test(String(error.message))) {
        console.log(`• suscriptores: ${row.email} ya existía, se omite.`);
        continue;
      }

      throw new Error(
        `No se pudo migrar a ${row.email}: ${error.message}`,
      );
    }
  }

  console.log(`✓ suscriptores: ${inserted.length} correos migrados.`);
  return inserted.length;
}

async function main() {
  await loadEnvFile();
  const config = getConfig();
  const client = createClient(config);

  console.log("Migrando datos locales a Supabase…");
  const newsCount = await migrateNews(client);
  const subscriberCount = await migrateSubscribers(client);

  console.log(
    `Listo. Noticias migradas: ${newsCount}. Suscriptores migrados: ${subscriberCount}.`,
  );
}

main().catch((error) => {
  console.error("\nError:", error.message);
  process.exitCode = 1;
});
