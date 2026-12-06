"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { isCategoryName } from "@/lib/categories";
import { fromDateTimeLocalValue } from "@/lib/format";
import { hasUsefulBody } from "@/lib/news-content";
import { isRealNewsImage, REAL_IMAGE_REQUIRED_MESSAGE } from "@/lib/news-image";
import { parseSourceLines } from "@/lib/news-sources";
import {
  extractTags,
  rememberSources,
} from "@/lib/source-memory";
import {
  createNews,
  deleteNews,
  getNewsById,
  setNewsVisibility,
  updateNews,
} from "@/lib/news";
import type {
  NewsFormState,
  NewsSource,
  PublicationScope,
} from "@/lib/news-types";

const PUBLICATION_SCOPES = new Set<PublicationScope>([
  "both",
  "home",
  "section",
  "hidden",
]);

function readPublication(formData: FormData): PublicationScope {
  const value = String(formData.get("publication") ?? "").trim();

  return PUBLICATION_SCOPES.has(value as PublicationScope)
    ? (value as PublicationScope)
    : "both";
}

function readText(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function revalidatePublicSite() {
  revalidatePath("/", "layout");
}

async function rememberFormSources(
  sources: NewsSource[],
  meta: { category: string; title: string; excerpt: string },
) {
  if (sources.length === 0) return;

  try {
    await rememberSources(sources, {
      category: meta.category,
      tags: extractTags(`${meta.title} ${meta.excerpt}`),
    });
  } catch (error) {
    console.warn(
      "[admin] No se pudo guardar la memoria de fuentes.",
      error instanceof Error ? error.message : error,
    );
  }
}

export async function saveNewsAction(
  prevState: NewsFormState,
  formData: FormData,
): Promise<NewsFormState> {
  await requireAdmin();

  const id = readText(formData, "id");
  const title = readText(formData, "title");
  const volanta = readText(formData, "volanta");
  const excerpt = readText(formData, "excerpt");
  const category = readText(formData, "category");
  const image = readText(formData, "image");
  const author = readText(formData, "author") || "Redacción Celiad";
  const body = readText(formData, "body");
  const sourcesText = readText(formData, "sources");
  const sources = parseSourceLines(sourcesText);
  const publishedAtInput = readText(formData, "publishedAt");
  const featured = formData.get("featured") === "on";
  const sectionFeatured = formData.get("sectionFeatured") === "on";
  const breaking = formData.get("breaking") === "on";
  const opinion = formData.get("opinion") === "on";
  const publication = readPublication(formData);

  const values = {
    title,
    volanta,
    excerpt,
    category,
    image,
    publishedAt: publishedAtInput,
    author,
    body,
    sources: sourcesText,
    featured,
    sectionFeatured,
    breaking,
    opinion,
    publication,
  };
  const attempt = (prevState.attempt ?? 0) + 1;
  const fail = (error: string): NewsFormState => ({ error, values, attempt });

  if (!title || !excerpt || !body) {
    return fail("Completá el título, la bajada y el cuerpo de la noticia.");
  }

  if (!hasUsefulBody(body)) {
    return fail(
      "El cuerpo necesita al menos un párrafo con contenido antes de publicar.",
    );
  }

  if (!isCategoryName(category)) {
    return fail("Elegí una categoría válida.");
  }

  if (!isRealNewsImage(image)) {
    return fail(REAL_IMAGE_REQUIRED_MESSAGE);
  }

  const publishedAt = fromDateTimeLocalValue(publishedAtInput);
  if (!publishedAt) {
    return fail("Indicá una fecha y hora válidas para la publicación.");
  }

  const input = {
    title,
    volanta,
    excerpt,
    category,
    image,
    author,
    body,
    sources,
    publishedAt,
    featured,
    sectionFeatured,
    breaking,
    opinion,
    showOnHome: publication === "both" || publication === "home",
    showInSection: publication === "both" || publication === "section",
  };

  if (id) {
    const existing = await getNewsById(id);
    if (!existing) {
      return fail("La noticia que intentaste editar ya no existe.");
    }

    try {
      await updateNews(id, input);
    } catch (error) {
      return fail(
        error instanceof Error
          ? error.message
          : "No se pudo guardar la noticia.",
      );
    }

    await rememberFormSources(sources, { category, title, excerpt });
    revalidatePublicSite();
    redirect("/admin?guardada=actualizada");
  }

  try {
    await createNews(input);
  } catch (error) {
    return fail(
      error instanceof Error
        ? error.message
        : "No se pudo crear la noticia.",
    );
  }

  await rememberFormSources(sources, { category, title, excerpt });
  revalidatePublicSite();
  redirect("/admin?guardada=creada");
}

export async function hideFromHomeAction(formData: FormData) {
  await requireAdmin();

  const id = readText(formData, "id");

  if (!id) {
    redirect("/admin?error=id-invalido");
  }

  const article = await setNewsVisibility(id, { showOnHome: false });

  if (!article) {
    redirect("/admin?error=no-encontrada");
  }

  revalidatePublicSite();
  redirect("/admin?oculta=portada");
}

export async function hideFromSectionAction(formData: FormData) {
  await requireAdmin();

  const id = readText(formData, "id");

  if (!id) {
    redirect("/admin?error=id-invalido");
  }

  const article = await setNewsVisibility(id, { showInSection: false });

  if (!article) {
    redirect("/admin?error=no-encontrada");
  }

  revalidatePublicSite();
  redirect("/admin?oculta=seccion");
}

export async function restoreNewsAction(formData: FormData) {
  await requireAdmin();

  const id = readText(formData, "id");

  if (!id) {
    redirect("/admin?error=id-invalido");
  }

  const article = await setNewsVisibility(id, {
    showOnHome: true,
    showInSection: true,
  });

  if (!article) {
    redirect("/admin?error=no-encontrada");
  }

  revalidatePublicSite();
  redirect("/admin?publicada=1");
}

export async function publishToHomeAction(formData: FormData) {
  await requireAdmin();

  const id = readText(formData, "id");

  if (!id) {
    redirect("/admin?error=id-invalido");
  }

  const article = await setNewsVisibility(id, { showOnHome: true });

  if (!article) {
    redirect("/admin?error=no-encontrada");
  }

  revalidatePublicSite();
  redirect("/admin?publicada=portada");
}

export async function publishToSectionAction(formData: FormData) {
  await requireAdmin();

  const id = readText(formData, "id");

  if (!id) {
    redirect("/admin?error=id-invalido");
  }

  const article = await setNewsVisibility(id, { showInSection: true });

  if (!article) {
    redirect("/admin?error=no-encontrada");
  }

  revalidatePublicSite();
  redirect("/admin?publicada=seccion");
}

export async function deleteNewsAction(formData: FormData) {
  await requireAdmin();

  const id = readText(formData, "id");

  if (!id) {
    redirect("/admin?error=id-invalido");
  }

  const deleted = await deleteNews(id);

  if (!deleted) {
    redirect("/admin?error=no-encontrada");
  }

  revalidatePublicSite();
  redirect("/admin?eliminada=1");
}
