"use server";

import type { ContactFormState } from "@/lib/contact-types";
import { saveContactMessage } from "@/lib/contact-messages";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function readText(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

export async function sendContactMessageAction(
  prevState: ContactFormState,
  formData: FormData,
): Promise<ContactFormState> {
  const name = readText(formData, "name");
  const email = readText(formData, "email");
  const subject = readText(formData, "subject");
  const message = readText(formData, "message");
  const honeypot = readText(formData, "website");
  const attempt = (prevState.attempt ?? 0) + 1;
  const values = { name, email, subject, message };

  // Campo invisible para bots. Si viene completo, respondemos como si el
  // envío hubiera funcionado y no guardamos nada.
  if (honeypot) return { ok: true, attempt };

  if (name.length < 2 || name.length > 80) {
    return {
      error: "Escribí tu nombre completo (entre 2 y 80 caracteres).",
      values,
      attempt,
    };
  }

  if (!EMAIL_PATTERN.test(email) || email.length > 160) {
    return {
      error: "Revisá el correo electrónico: no parece una dirección válida.",
      values,
      attempt,
    };
  }

  if (subject.length < 3 || subject.length > 120) {
    return {
      error: "Contanos el motivo de la consulta en el asunto (entre 3 y 120 caracteres).",
      values,
      attempt,
    };
  }

  if (message.length < 20 || message.length > 4_000) {
    return {
      error: "El mensaje tiene que tener entre 20 y 4.000 caracteres.",
      values,
      attempt,
    };
  }

  try {
    await saveContactMessage({ name, email, subject, message });
    return { ok: true, attempt };
  } catch (error) {
    console.warn(
      "[contacto] No se pudo guardar el mensaje.",
      error instanceof Error ? error.message : error,
    );
    return {
      error:
        "No pudimos guardar tu mensaje. Probá de nuevo en unos minutos o escribinos a redaccion@celiad.com.ar.",
      values,
      attempt,
    };
  }
}
