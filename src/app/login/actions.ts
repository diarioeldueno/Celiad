"use server";

import { redirect } from "next/navigation";
import {
  isAdminPasswordConfigured,
  startAdminSession,
  verifyAdminPassword,
} from "@/lib/admin-auth";

export type LoginFormState = {
  error?: string;
  next?: string;
  attempt?: number;
};

export async function loginAction(
  prevState: LoginFormState,
  formData: FormData,
): Promise<LoginFormState> {
  const password = String(formData.get("password") ?? "");
  const rawNext = String(formData.get("next") ?? "/admin");
  const next = rawNext.startsWith("/admin") ? rawNext : "/admin";
  const attempt = (prevState.attempt ?? 0) + 1;

  if (!isAdminPasswordConfigured()) {
    return {
      error:
        "El panel no tiene contraseña configurada. Definí ADMIN_PASSWORD en el entorno para habilitar el acceso.",
      next,
      attempt,
    };
  }

  if (!verifyAdminPassword(password)) {
    // Pequeña demora para desalentar intentos automatizados.
    await new Promise((resolve) => setTimeout(resolve, 350));

    return {
      error: "Contraseña incorrecta. Revisala e intentá de nuevo.",
      next,
      attempt,
    };
  }

  await startAdminSession();
  redirect(next);
}
