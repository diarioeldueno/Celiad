import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { getSupabaseServerClient, isSupabaseWriteEnabled } from "./supabase";

const DATA_DIR = path.join(process.cwd(), "data");
const SUBSCRIBERS_FILE = path.join(DATA_DIR, "subscribers.json");
const SUBSCRIBER_COLUMNS = "id,email,creado_en";

let writeQueue: Promise<void> = Promise.resolve();

export type Subscriber = {
  id: string;
  email: string;
  source: string;
  createdAt: string;
};

export type SubscribeResult = {
  status: "subscribed" | "already-subscribed";
  subscriber: Subscriber;
};

type SuscriptorRow = {
  id: string | number;
  email: string | null;
  creado_en: string | null;
};

function rowToSubscriber(row: SuscriptorRow): Subscriber {
  return {
    id: String(row.id),
    email: row.email ?? "",
    // La tabla del diario no guarda el origen: se muestra como alta del sitio.
    source: "sitio",
    createdAt: row.creado_en || new Date(0).toISOString(),
  };
}

async function readAll() {
  try {
    const raw = await fs.readFile(SUBSCRIBERS_FILE, "utf8");
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Subscriber[]) : [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }
    throw error;
  }
}

async function writeAll(subscribers: Subscriber[]) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(
    SUBSCRIBERS_FILE,
    `${JSON.stringify(subscribers, null, 2)}\n`,
    "utf8",
  );
}

async function mutate<T>(
  callback: (subscribers: Subscriber[]) => T,
): Promise<T> {
  const run = async () => {
    const subscribers = await readAll();
    const result = callback(subscribers);
    await writeAll(subscribers);
    return result;
  };

  const result = writeQueue.then(run, run);
  writeQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

async function findByEmail(email: string) {
  const client = getSupabaseServerClient();
  if (!client) return null;

  const { data, error } = await client
    .from("suscriptores")
    .select(SUBSCRIBER_COLUMNS)
    .eq("email", email)
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(`Supabase no pudo buscar el correo: ${error.message}`);
  }

  return data ? rowToSubscriber(data as SuscriptorRow) : null;
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string) {
  return (
    email.length > 0 &&
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

export async function getSubscribers() {
  if (isSupabaseWriteEnabled()) {
    const client = getSupabaseServerClient();
    if (client) {
      const { data, error } = await client
        .from("suscriptores")
        .select(SUBSCRIBER_COLUMNS)
        .order("creado_en", { ascending: false });

      if (error) {
        throw new Error(
          `Supabase no pudo leer los suscriptores: ${error.message}`,
        );
      }

      return (data ?? []).map((row) => rowToSubscriber(row as SuscriptorRow));
    }
  }

  const subscribers = await readAll();

  return [...subscribers].sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function getSubscriberCount() {
  if (isSupabaseWriteEnabled()) {
    const client = getSupabaseServerClient();
    if (client) {
      const { count, error } = await client
        .from("suscriptores")
        .select("id", { count: "exact", head: true });

      if (error) {
        throw new Error(
          `Supabase no pudo contar los suscriptores: ${error.message}`,
        );
      }

      return count ?? 0;
    }
  }

  return (await readAll()).length;
}

export async function subscribeEmail(
  email: string,
  source = "sitio",
): Promise<SubscribeResult> {
  const normalizedEmail = normalizeEmail(email);
  const normalizedSource = source.trim().slice(0, 80) || "sitio";

  if (isSupabaseWriteEnabled()) {
    const client = getSupabaseServerClient();
    if (client) {
      const existing = await findByEmail(normalizedEmail);
      if (existing) {
        return { status: "already-subscribed", subscriber: existing };
      }

      const { data, error } = await client
        .from("suscriptores")
        .insert({
          email: normalizedEmail,
          creado_en: new Date().toISOString(),
        })
        .select(SUBSCRIBER_COLUMNS)
        .single();

      if (error) {
        // 23505 = unique_violation. Puede pasar si dos personas se suscriben
        // al mismo tiempo o si la tabla ya tenía el correo.
        if (error.code === "23505") {
          const subscriber = await findByEmail(normalizedEmail);
          if (subscriber) {
            return { status: "already-subscribed", subscriber };
          }
        }

        throw new Error(
          `Supabase no pudo guardar la suscripción: ${error.message}`,
        );
      }

      return {
        status: "subscribed",
        subscriber: rowToSubscriber(data as SuscriptorRow),
      };
    }
  }

  return mutate((subscribers) => {
    const existing = subscribers.find(
      (subscriber) => subscriber.email === normalizedEmail,
    );

    if (existing) {
      return { status: "already-subscribed", subscriber: existing };
    }

    const subscriber: Subscriber = {
      id: randomUUID(),
      email: normalizedEmail,
      source: normalizedSource,
      createdAt: new Date().toISOString(),
    };

    subscribers.push(subscriber);
    return { status: "subscribed", subscriber };
  });
}

export async function getSubscriberById(id: string) {
  if (isSupabaseWriteEnabled()) {
    const client = getSupabaseServerClient();
    if (client) {
      const { data, error } = await client
        .from("suscriptores")
        .select(SUBSCRIBER_COLUMNS)
        .eq("id", id)
        .maybeSingle();

      if (error) {
        throw new Error(
          `Supabase no pudo leer el suscriptor: ${error.message}`,
        );
      }

      return data ? rowToSubscriber(data as SuscriptorRow) : null;
    }
  }

  const subscribers = await readAll();
  return subscribers.find((subscriber) => subscriber.id === id) ?? null;
}

export async function removeSubscriber(id: string) {
  if (isSupabaseWriteEnabled()) {
    const client = getSupabaseServerClient();
    if (!client) return false;

    const { error, count } = await client
      .from("suscriptores")
      .delete({ count: "exact" })
      .eq("id", id);

    if (error) {
      throw new Error(
        `Supabase no pudo eliminar al suscriptor: ${error.message}`,
      );
    }

    return (count ?? 0) > 0;
  }

  return mutate((subscribers) => {
    const index = subscribers.findIndex((subscriber) => subscriber.id === id);
    if (index === -1) return false;

    subscribers.splice(index, 1);
    return true;
  });
}
