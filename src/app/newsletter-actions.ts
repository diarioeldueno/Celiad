"use server";

import { revalidatePath } from "next/cache";
import {
  isValidEmail,
  normalizeEmail,
  removeSubscriber,
  subscribeEmail,
} from "@/lib/subscribers";

export type NewsletterFormState = {
  status?: "error" | "subscribed" | "already-subscribed";
  message?: string;
  email?: string;
  attempt?: number;
};

export async function subscribeAction(
  prevState: NewsletterFormState,
  formData: FormData,
): Promise<NewsletterFormState> {
  const rawEmail = String(formData.get("email") ?? "");
  const email = normalizeEmail(rawEmail);
  const source = String(formData.get("source") ?? "sitio");
  const attempt = (prevState.attempt ?? 0) + 1;

  if (!isValidEmail(email)) {
    return {
      status: "error",
      message: "Ingresá un correo electrónico válido para suscribirte.",
      email: rawEmail.trim(),
      attempt,
    };
  }

  try {
    const result = await subscribeEmail(email, source);

    if (result.status === "already-subscribed") {
      return {
        status: "already-subscribed",
        message: "Ese correo ya está suscripto al newsletter de Celiad.",
        email: "",
        attempt,
      };
    }

    revalidatePath("/admin");
    revalidatePath("/admin/suscriptores");

    return {
      status: "subscribed",
      message:
        "¡Listo! Tu suscripción quedó guardada. Vas a recibir La mañana de Celiad.",
      email: "",
      attempt,
    };
  } catch {
    return {
      status: "error",
      message:
        "No pudimos guardar tu suscripción en este momento. Probá de nuevo en unos segundos.",
      email,
      attempt,
    };
  }
}

export type UnsubscribeState = {
  status?: "done" | "error";
  message?: string;
  attempt?: number;
};

export async function unsubscribeAction(
  prevState: UnsubscribeState,
  formData: FormData,
): Promise<UnsubscribeState> {
  const id = String(formData.get("id") ?? "").trim();
  const attempt = (prevState.attempt ?? 0) + 1;

  if (!id) {
    return {
      status: "error",
      message:
        "No pudimos identificar la suscripción. Revisá el enlace del correo.",
      attempt,
    };
  }

  try {
    const removed = await removeSubscriber(id);

    revalidatePath("/admin", "layout");
    revalidatePath("/admin/suscriptores");

    return {
      status: "done",
      message: removed
        ? "Listo. Tu correo se eliminó de la lista y no vas a recibir más ediciones."
        : "Tu correo ya no figuraba en la lista de suscriptores.",
      attempt,
    };
  } catch {
    return {
      status: "error",
      message:
        "No pudimos completar la baja en este momento. Probá de nuevo en unos segundos.",
      attempt,
    };
  }
}
