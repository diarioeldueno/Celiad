import { createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_SESSION_COOKIE = "celiad_admin_session";
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 8;

// Al cambiar la versión se invalidan las sesiones emitidas por versiones
// anteriores del panel, por ejemplo al pasar de cookie persistente a cookie
// de sesión.
const SESSION_TOKEN_VERSION = 2;

const DEV_SECRET = "celiad-dev-session-secret";

function getConfiguredPassword() {
  const password = process.env.ADMIN_PASSWORD?.trim();
  return password || null;
}

/** Indica si el entorno permite iniciar sesión (con respaldo de desarrollo). */
export function isAdminAccessConfigured() {
  return Boolean(getConfiguredPassword()) || process.env.NODE_ENV !== "production";
}

function getSessionSecret() {
  const configured =
    process.env.ADMIN_SESSION_SECRET?.trim() || getConfiguredPassword();
  if (configured) return configured;

  // El secreto de desarrollo es público (está en el código), por lo que nunca
  // debe aceptarse en producción. Sin contraseña ni secreto configurado, las
  // sesiones quedan inválidas y el panel no permite el acceso.
  if (process.env.NODE_ENV !== "production") return DEV_SECRET;

  return null;
}

function sign(value: string) {
  const secret = getSessionSecret();
  if (!secret) return null;

  return createHmac("sha256", secret).update(value).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const first = Buffer.from(a);
  const second = Buffer.from(b);

  return first.length === second.length && timingSafeEqual(first, second);
}

export function createAdminSessionToken() {
  const payload = Buffer.from(
    JSON.stringify({
      v: SESSION_TOKEN_VERSION,
      exp: Date.now() + ADMIN_SESSION_TTL_SECONDS * 1000,
    }),
  ).toString("base64url");
  const signature = sign(payload);

  if (!signature) {
    throw new Error(
      "No hay ADMIN_PASSWORD ni ADMIN_SESSION_SECRET configurados para firmar la sesión.",
    );
  }

  return `${payload}.${signature}`;
}

export function isValidAdminSessionToken(token: string | undefined) {
  if (!token) return false;

  const [payload, signature] = token.split(".");
  if (!payload || !signature) return false;

  const expected = sign(payload);
  if (!expected || !safeEqual(signature, expected)) return false;

  try {
    const data = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as { v?: unknown; exp?: unknown };

    return (
      data.v === SESSION_TOKEN_VERSION &&
      typeof data.exp === "number" &&
      data.exp > Date.now()
    );
  } catch {
    return false;
  }
}
