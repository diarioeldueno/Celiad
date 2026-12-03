import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  isAdminAccessConfigured,
  isValidAdminSessionToken,
} from "./admin-session";

const DEV_PASSWORD = "celiad-dev";

function getConfiguredPassword() {
  const password = process.env.ADMIN_PASSWORD?.trim();
  return password || null;
}

function getAdminPassword() {
  const configured = getConfiguredPassword();
  if (configured) return configured;

  // Respaldo exclusivo para desarrollo local. En producción el acceso queda
  // deshabilitado si ADMIN_PASSWORD no está definida.
  if (process.env.NODE_ENV !== "production") return DEV_PASSWORD;

  return null;
}

function safeEqual(a: string, b: string) {
  const first = Buffer.from(a);
  const second = Buffer.from(b);

  return first.length === second.length && timingSafeEqual(first, second);
}

export function isAdminPasswordConfigured() {
  return isAdminAccessConfigured();
}

export function usesDevelopmentPassword() {
  return !getConfiguredPassword() && process.env.NODE_ENV !== "production";
}

export function verifyAdminPassword(value: string) {
  const expected = getAdminPassword();
  if (!expected) return false;

  return safeEqual(value, expected);
}

export async function isAdminAuthenticated() {
  // En producción, sin contraseña configurada no existe forma válida de
  // iniciar sesión. Esto también descarta sesiones antiguas o forjadas.
  if (!isAdminPasswordConfigured()) return false;

  const cookieStore = await cookies();
  return isValidAdminSessionToken(
    cookieStore.get(ADMIN_SESSION_COOKIE)?.value,
  );
}

export async function requireAdmin() {
  if (!(await isAdminAuthenticated())) {
    redirect("/login");
  }
}

export async function startAdminSession() {
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, createAdminSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    // Sin maxAge ni expires: es una cookie de sesión y el navegador la borra
    // al cerrarse. El token firmado, además, vence a las 8 horas.
  });
}

export async function clearAdminSession() {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_SESSION_COOKIE);
}
