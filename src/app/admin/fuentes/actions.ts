"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { addSavedSource, deleteSavedSource } from "@/lib/source-memory";

function readText(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function readTags(formData: FormData) {
  return readText(formData, "tags")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

export async function addSourceAction(formData: FormData) {
  await requireAdmin();

  const url = readText(formData, "url");
  if (!url) {
    redirect("/admin/fuentes?error=url");
  }

  const saved = await addSavedSource({
    url,
    title: readText(formData, "title"),
    category: readText(formData, "category") || "Sin categoría",
    tags: readTags(formData),
  });

  if (!saved) {
    redirect("/admin/fuentes?error=invalida");
  }

  revalidatePath("/admin/fuentes");
  redirect("/admin/fuentes?guardada=1");
}

export async function deleteSourceAction(formData: FormData) {
  await requireAdmin();

  const id = readText(formData, "id");
  if (!id) {
    redirect("/admin/fuentes?error=id-invalido");
  }

  const removed = await deleteSavedSource(id);
  if (!removed) {
    redirect("/admin/fuentes?error=no-encontrada");
  }

  revalidatePath("/admin/fuentes");
  redirect("/admin/fuentes?eliminada=1");
}
