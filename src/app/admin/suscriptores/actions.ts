"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { getPublicNewsArticles } from "@/lib/news";
import { sendDailyNewsletter } from "@/lib/newsletter-campaigns";
import { getSubscribers, removeSubscriber } from "@/lib/subscribers";

const MAX_ARTICLES = 6;

export type NewsletterSendState = {
  status?: "error";
  message?: string;
  attempt?: number;
};

function readText(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

export async function sendNewsletterAction(
  prevState: NewsletterSendState,
  formData: FormData,
): Promise<NewsletterSendState> {
  await requireAdmin();

  const subject = readText(formData, "subject");
  const intro = readText(formData, "intro");
  const selectedIds = [
    ...new Set(
      formData
        .getAll("articleIds")
        .map((value) => String(value).trim())
        .filter(Boolean),
    ),
  ];
  const attempt = (prevState.attempt ?? 0) + 1;

  if (!subject) {
    return {
      status: "error",
      message: "Escribí un asunto para el newsletter.",
      attempt,
    };
  }

  if (subject.length > 140) {
    return {
      status: "error",
      message: "El asunto no puede superar los 140 caracteres.",
      attempt,
    };
  }

  if (intro.length > 1200) {
    return {
      status: "error",
      message: "La bajada no puede superar los 1200 caracteres.",
      attempt,
    };
  }

  if (selectedIds.length === 0) {
    return {
      status: "error",
      message: "Seleccioná al menos una noticia para enviar.",
      attempt,
    };
  }

  if (selectedIds.length > MAX_ARTICLES) {
    return {
      status: "error",
      message: `Podés incluir hasta ${MAX_ARTICLES} noticias por edición.`,
      attempt,
    };
  }

  const publicNews = await getPublicNewsArticles();
  const articlesById = new Map(
    publicNews.map((article) => [article.id, article]),
  );
  const articles = selectedIds
    .map((id) => articlesById.get(id))
    .filter((article) => article !== undefined);

  if (articles.length !== selectedIds.length) {
    return {
      status: "error",
      message:
        "Una de las noticias seleccionadas ya no está publicada. Recargá la página y volvé a elegir.",
      attempt,
    };
  }

  const subscribers = await getSubscribers();

  let result: Awaited<ReturnType<typeof sendDailyNewsletter>>;

  try {
    result = await sendDailyNewsletter({
      subject,
      intro,
      articles,
      subscribers,
    });
  } catch (error) {
    console.error("No se pudo enviar el newsletter", error);

    return {
      status: "error",
      message:
        "No pudimos completar el envío. Revisá la configuración y volvé a intentar.",
      attempt,
    };
  }

  if (result.status === "failed") {
    return {
      status: "error",
      message: result.error,
      attempt,
    };
  }

  revalidatePath("/admin", "layout");
  revalidatePath("/newsletters");

  if (result.status === "already-sent") {
    redirect("/admin/suscriptores?ya-enviado=1");
  }

  redirect("/admin/suscriptores?enviado=1");
}

export async function deleteSubscriberAction(formData: FormData) {
  await requireAdmin();

  const id = readText(formData, "id");

  if (!id) {
    redirect("/admin/suscriptores?error=id-invalido");
  }

  const removed = await removeSubscriber(id);

  if (!removed) {
    redirect("/admin/suscriptores?error=no-encontrado");
  }

  revalidatePath("/admin", "layout");
  revalidatePath("/admin/suscriptores");

  redirect("/admin/suscriptores?eliminado=1");
}
