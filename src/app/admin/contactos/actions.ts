"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { deleteContactMessage } from "@/lib/contact-messages";

export async function deleteContactAction(formData: FormData) {
  await requireAdmin();

  const id = String(formData.get("id") ?? "").trim();
  if (!id) {
    redirect("/admin/contactos?error=id-invalido");
  }

  const removed = await deleteContactMessage(id);
  if (!removed) {
    redirect("/admin/contactos?error=no-encontrado");
  }

  revalidatePath("/admin/contactos");
  redirect("/admin/contactos?eliminado=1");
}
