"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  sendNewsletterAction,
  type NewsletterSendState,
} from "@/app/admin/suscriptores/actions";

const MAX_ARTICLES = 6;

export type NewsletterArticleOption = {
  id: string;
  title: string;
  category: string;
  author: string;
  dateLabel: string;
};

type NewsletterSendFormProps = {
  articles: NewsletterArticleOption[];
  subscriberCount: number;
  defaultSubject: string;
  defaultIntro: string;
  emailConfigured: boolean;
};

function SubmitButton({
  count,
  emailConfigured,
}: {
  count: number;
  emailConfigured: boolean;
}) {
  const { pending } = useFormStatus();
  const isDisabled = pending || count === 0;
  const label = emailConfigured
    ? `Enviar a ${count} ${count === 1 ? "suscriptor" : "suscriptores"}`
    : "Registrar envío local";

  return (
    <button
      type="submit"
      disabled={isDisabled}
      onClick={(event) => {
        if (pending) return;

        const message = emailConfigured
          ? `¿Enviar el newsletter a ${count} ${
              count === 1 ? "suscriptor" : "suscriptores"
            }? Solo se permite un envío por día y esta acción no se puede deshacer.`
          : "Esto va a registrar la edición de hoy y consumir el cupo diario, pero no va a enviar correos porque Resend no está configurado. ¿Continuar?";

        if (!window.confirm(message)) {
          event.preventDefault();
        }
      }}
      className="inline-flex items-center justify-center bg-brand px-6 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
    >
      {pending
        ? emailConfigured
          ? "Enviando…"
          : "Registrando…"
        : label}
    </button>
  );
}

export function NewsletterSendForm({
  articles,
  subscriberCount,
  defaultSubject,
  defaultIntro,
  emailConfigured,
}: NewsletterSendFormProps) {
  const [state, formAction] = useActionState<NewsletterSendState, FormData>(
    sendNewsletterAction,
    {},
  );
  const [selected, setSelected] = useState<string[]>(() =>
    articles.slice(0, 5).map((article) => article.id),
  );
  const selectionFull = selected.length >= MAX_ARTICLES;

  const toggleArticle = (id: string, checked: boolean) => {
    setSelected((current) => {
      if (checked) {
        if (current.includes(id) || current.length >= MAX_ARTICLES) {
          return current;
        }

        return [...current, id];
      }

      return current.filter((articleId) => articleId !== id);
    });
  };

  return (
    <form action={formAction} className="space-y-6">
      {state.message && (
        <div
          role="alert"
          className="border-l-4 border-brand bg-brand/5 px-4 py-3 text-sm leading-relaxed text-brand"
        >
          {state.message}
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        <div className="md:col-span-2">
          <label
            htmlFor="newsletter-subject"
            className="block text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-600"
          >
            Asunto del correo
          </label>
          <input
            id="newsletter-subject"
            name="subject"
            type="text"
            required
            maxLength={140}
            defaultValue={defaultSubject}
            className="mt-2 w-full border border-rule bg-white px-3 py-2.5 text-sm text-ink shadow-sm placeholder:text-zinc-400 focus:border-brand focus:outline-none focus-visible:ring-1 focus-visible:ring-brand"
          />
          <p className="mt-1.5 text-[11px] text-zinc-500">
            Es la línea que van a ver en la bandeja de entrada. Máximo 140
            caracteres.
          </p>
        </div>

        <div className="md:col-span-2">
          <label
            htmlFor="newsletter-intro"
            className="block text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-600"
          >
            Bajada editorial{" "}
            <span className="font-medium normal-case tracking-normal text-zinc-400">
              (opcional)
            </span>
          </label>
          <textarea
            id="newsletter-intro"
            name="intro"
            rows={3}
            maxLength={1200}
            defaultValue={defaultIntro}
            className="mt-2 w-full resize-y border border-rule bg-white px-3 py-2.5 text-sm leading-relaxed text-ink shadow-sm placeholder:text-zinc-400 focus:border-brand focus:outline-none focus-visible:ring-1 focus-visible:ring-brand"
          />
          <p className="mt-1.5 text-[11px] text-zinc-500">
            Un párrafo breve para presentar la edición. Si lo dejás vacío, el
            correo empieza directamente con las noticias.
          </p>
        </div>
      </div>

      <fieldset>
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-3">
          <legend className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-600">
            Noticias incluidas
          </legend>
          <span
            aria-live="polite"
            className={`text-[10px] font-semibold uppercase tracking-[0.12em] ${
              selectionFull ? "text-brand" : "text-zinc-400"
            }`}
          >
            {selected.length} de {MAX_ARTICLES} seleccionadas
          </span>
        </div>

        <div className="mt-3 space-y-2">
          {articles.map((article) => {
            const checked = selected.includes(article.id);

            return (
              <label
                key={article.id}
                className={`flex cursor-pointer items-start gap-3 border px-4 py-3 transition-colors ${
                  checked
                    ? "border-brand/40 bg-brand/[0.03]"
                    : "border-rule bg-paper hover:border-zinc-300"
                } ${!checked && selectionFull ? "cursor-not-allowed opacity-55" : ""}`}
              >
                <input
                  type="checkbox"
                  name="articleIds"
                  value={article.id}
                  checked={checked}
                  disabled={!checked && selectionFull}
                  onChange={(event) =>
                    toggleArticle(article.id, event.target.checked)
                  }
                  className="mt-0.5 h-4 w-4 shrink-0 accent-brand"
                />
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[9px] font-bold uppercase tracking-[0.12em] text-zinc-400">
                    <span className="text-brand">{article.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{article.dateLabel}</span>
                  </span>
                  <span className="mt-1 block font-serif text-base font-bold leading-snug text-ink">
                    {article.title}
                  </span>
                  <span className="mt-1 block text-[11px] text-zinc-500">
                    Por {article.author}
                  </span>
                </span>
              </label>
            );
          })}
        </div>

        <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">
          Las primeras cinco noticias vienen seleccionadas. Podés elegir hasta{" "}
          {MAX_ARTICLES}; se envían en el orden en que aparecen en esta lista.
        </p>
      </fieldset>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-rule pt-5">
        <p className="max-w-md text-[11px] leading-relaxed text-zinc-500">
          {emailConfigured
            ? `El correo se envía a ${subscriberCount} ${
                subscriberCount === 1 ? "suscriptor" : "suscriptores"
              } mediante Resend.`
            : "Modo local: el envío queda en el historial, pero no se entregan correos. Configurá RESEND_API_KEY y NEWSLETTER_FROM_EMAIL para activar la entrega real."}
        </p>
        <SubmitButton
          count={selected.length}
          emailConfigured={emailConfigured}
        />
      </div>
    </form>
  );
}
