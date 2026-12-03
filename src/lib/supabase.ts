import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function readEnv(name: string) {
  return process.env[name]?.trim() ?? "";
}

/**
 * La URL del proyecto a veces se copia desde el panel con `/rest/v1/` al
 * final. El cliente de Supabase espera solo el origen.
 */
export function normalizeSupabaseUrl(value: string) {
  return value
    .trim()
    .replace(/\/rest\/v1\/?$/i, "")
    .replace(/\/+$/, "");
}

export function getSupabaseUrl() {
  return normalizeSupabaseUrl(readEnv("NEXT_PUBLIC_SUPABASE_URL"));
}

export function getSupabaseAnonKey() {
  return readEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
}

export function getSupabaseServiceKey() {
  return (
    readEnv("SUPABASE_SERVICE_ROLE_KEY") ||
    readEnv("SUPABASE_SECRET_KEY") ||
    ""
  );
}

export function isSupabaseConfigured() {
  return Boolean(getSupabaseUrl() && getSupabaseAnonKey());
}

/** Las escrituras del panel solo se habilitan con una clave de servidor. */
export function isSupabaseWriteEnabled() {
  return isSupabaseConfigured() && Boolean(getSupabaseServiceKey());
}

let anonClient: SupabaseClient | null = null;
let serviceClient: SupabaseClient | null = null;

function createSupabaseClient(key: string) {
  const url = getSupabaseUrl();
  if (!url || !key) return null;

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export function getSupabaseClient() {
  if (!isSupabaseConfigured()) return null;

  if (!anonClient) {
    anonClient = createSupabaseClient(getSupabaseAnonKey());
  }

  return anonClient;
}

/**
 * Cliente de servidor. Bypassa RLS y nunca debe importarse desde un componente
 * de cliente. Se usa para las mutaciones del panel y para las lecturas cuando
 * la clave pública todavía no tiene permisos de SELECT.
 */
export function getSupabaseServerClient() {
  if (!isSupabaseWriteEnabled()) return null;

  if (!serviceClient) {
    serviceClient = createSupabaseClient(getSupabaseServiceKey());
  }

  return serviceClient;
}

export function getSupabaseReadClient() {
  return getSupabaseServerClient() ?? getSupabaseClient();
}

export type SupabaseConfigStatus = {
  configured: boolean;
  writeEnabled: boolean;
  mode: "supabase" | "local";
};

export function getSupabaseConfigStatus(): SupabaseConfigStatus {
  const configured = isSupabaseConfigured();
  const writeEnabled = isSupabaseWriteEnabled();

  return {
    configured,
    writeEnabled,
    mode: writeEnabled ? "supabase" : "local",
  };
}
