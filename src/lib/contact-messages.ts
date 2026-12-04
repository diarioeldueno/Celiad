import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import {
  getSupabaseServerClient,
  isSupabaseWriteEnabled,
} from "./supabase";

const DATA_DIR = path.join(process.cwd(), "data");
const CONTACTS_FILE = path.join(DATA_DIR, "contactos.json");
const CONTACT_COLUMNS = "id,nombre,email,asunto,mensaje,creado_en";
const SUPABASE_RETRY_MS = 10 * 60 * 1000;

export type ContactMessage = {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
};

export type ContactInput = {
  name: string;
  email: string;
  subject: string;
  message: string;
};

type ContactoRow = {
  id: string | number;
  nombre: string | null;
  email: string | null;
  asunto: string | null;
  mensaje: string | null;
  creado_en: string | null;
};

let writeQueue: Promise<void> = Promise.resolve();
let supabaseBlockedUntil = 0;

function isMissingTable(error: { code?: string; message?: string }) {
  return Boolean(
    error.code === "42P01" ||
      error.code === "PGRST205" ||
      /could not find the table|relation .* does not exist|no existe la relaci/i.test(
        error.message ?? "",
      ),
  );
}

function rowToContact(row: ContactoRow): ContactMessage {
  return {
    id: String(row.id),
    name: row.nombre?.trim() || "Sin nombre",
    email: row.email?.trim() || "",
    subject: row.asunto?.trim() || "Sin asunto",
    message: row.mensaje?.trim() || "",
    createdAt: row.creado_en || new Date(0).toISOString(),
  };
}

function normalizeLocalContact(value: unknown): ContactMessage | null {
  if (!value || typeof value !== "object") return null;

  const candidate = value as Record<string, unknown>;
  const id =
    typeof candidate.id === "string" && candidate.id.trim()
      ? candidate.id
      : randomUUID();
  const name =
    typeof candidate.name === "string" ? candidate.name.trim() : "";
  const email =
    typeof candidate.email === "string" ? candidate.email.trim() : "";
  const subject =
    typeof candidate.subject === "string" ? candidate.subject.trim() : "";
  const message =
    typeof candidate.message === "string" ? candidate.message.trim() : "";

  if (!name || !email || !subject || !message) return null;

  return {
    id,
    name,
    email,
    subject,
    message,
    createdAt:
      typeof candidate.createdAt === "string" && candidate.createdAt
        ? candidate.createdAt
        : new Date(0).toISOString(),
  };
}

async function readLocalContacts() {
  try {
    const raw = await fs.readFile(CONTACTS_FILE, "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map((item) => normalizeLocalContact(item))
      .filter((item): item is ContactMessage => item !== null);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    console.warn(
      "[contactos] No se pudo leer el archivo local.",
      error instanceof Error ? error.message : error,
    );
    return [];
  }
}

async function writeLocalContacts(messages: ContactMessage[]) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(
    CONTACTS_FILE,
    `${JSON.stringify(messages, null, 2)}\n`,
    "utf8",
  );
}

async function appendLocalContact(message: ContactMessage) {
  const run = async () => {
    const current = await readLocalContacts();
    current.push(message);
    await writeLocalContacts(current);
  };

  const result = writeQueue.then(run, run);
  writeQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

async function readSupabaseContacts() {
  if (!isSupabaseWriteEnabled() || Date.now() < supabaseBlockedUntil) return [];

  const client = getSupabaseServerClient();
  if (!client) return [];

  const { data, error } = await client
    .from("contactos")
    .select(CONTACT_COLUMNS)
    .order("creado_en", { ascending: false })
    .limit(500);

  if (error) {
    if (isMissingTable(error)) {
      supabaseBlockedUntil = Date.now() + SUPABASE_RETRY_MS;
      return [];
    }

    console.warn("[contactos] No se pudo leer Supabase.", error.message);
    return [];
  }

  return (data ?? []).map((row) => rowToContact(row as ContactoRow));
}

export async function saveContactMessage(input: ContactInput) {
  const createdAt = new Date().toISOString();
  const message: ContactMessage = {
    id: randomUUID(),
    name: input.name,
    email: input.email,
    subject: input.subject,
    message: input.message,
    createdAt,
  };

  if (isSupabaseWriteEnabled() && Date.now() >= supabaseBlockedUntil) {
    const client = getSupabaseServerClient();

    if (client) {
      const { data, error } = await client
        .from("contactos")
        .insert({
          id: message.id,
          nombre: message.name,
          email: message.email,
          asunto: message.subject,
          mensaje: message.message,
          creado_en: message.createdAt,
        })
        .select(CONTACT_COLUMNS)
        .single();

      if (!error && data) {
        return rowToContact(data as ContactoRow);
      }

      if (error && isMissingTable(error)) {
        supabaseBlockedUntil = Date.now() + SUPABASE_RETRY_MS;
      } else if (error) {
        console.warn(
          "[contactos] No se pudo guardar en Supabase; se usa el respaldo local.",
          error.message,
        );
      }
    }
  }

  await appendLocalContact(message);
  return message;
}

export async function getContactMessages() {
  const [local, remote] = await Promise.all([
    readLocalContacts(),
    readSupabaseContacts(),
  ]);
  const byId = new Map<string, ContactMessage>();

  for (const message of local) byId.set(message.id, message);

  for (const message of remote) {
    if (!byId.has(message.id)) byId.set(message.id, message);
  }

  return [...byId.values()].sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function deleteContactMessage(id: string) {
  let removed = false;

  const run = async () => {
    const current = await readLocalContacts();
    const next = current.filter((message) => message.id !== id);
    if (next.length !== current.length) {
      removed = true;
      await writeLocalContacts(next);
    }
  };

  const result = writeQueue.then(run, run);
  writeQueue = result.then(
    () => undefined,
    () => undefined,
  );
  await result;

  if (isSupabaseWriteEnabled() && Date.now() >= supabaseBlockedUntil) {
    const client = getSupabaseServerClient();

    if (client) {
      const { data, error } = await client
        .from("contactos")
        .delete()
        .eq("id", id)
        .select("id");

      if (!error && data && data.length > 0) removed = true;

      if (error && isMissingTable(error)) {
        supabaseBlockedUntil = Date.now() + SUPABASE_RETRY_MS;
      } else if (error) {
        console.warn(
          "[contactos] No se pudo eliminar en Supabase.",
          error.message,
        );
      }
    }
  }

  return removed;
}
