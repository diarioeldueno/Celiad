"use server";

import { revalidatePath } from "next/cache";
import { removeSubscriber } from "@/lib/subscribers";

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
      message: "No pudimos identificar la suscripción. Revisá el enlace del correo.",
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
