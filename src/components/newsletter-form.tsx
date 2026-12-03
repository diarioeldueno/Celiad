"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  subscribeAction,
  type NewsletterFormState,
} from "@/app/newsletter-actions";

type NewsletterFormProps = {
  idPrefix?: string;
  source?: string;
  tone?: "dark" | "light";
};

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="bg-brand px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-brand-dark disabled:cursor-wait disabled:opacity-60"
    >
      {pending ? "Suscribiendo…" : "Suscribirme"}
    </button>
  );
}

export function NewsletterForm({
  idPrefix = "newsletter",
  source = "sitio",
  tone = "dark",
}: NewsletterFormProps) {
  const [state, formAction] = useActionState<NewsletterFormState, FormData>(
    subscribeAction,
    {},
  );
  const inputId = `${idPrefix}-email`;
  const messageId = `${idPrefix}-message`;
  const isError = state.status === "error";
  const isLight = tone === "light";

  return (
    <div>
      <form
        key={state.attempt ?? 0}
        action={formAction}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <input type="hidden" name="source" value={source} />
        <label htmlFor={inputId} className="sr-only">
          Correo electrónico
        </label>
        <input
          id={inputId}
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="tu@email.com"
          defaultValue={state.email ?? ""}
          aria-describedby={state.message ? messageId : undefined}
          className={`min-w-0 flex-1 border px-3 py-2.5 text-sm focus:outline-none focus-visible:ring-2 ${
            isLight
              ? "border-rule bg-white text-ink placeholder:text-zinc-400 focus:border-brand focus-visible:ring-brand/30"
              : "border-white/20 bg-white/10 text-white placeholder:text-white/35 focus:border-white/50 focus-visible:ring-white/40"
          }`}
        />
        <SubmitButton />
      </form>

      {state.message && (
        <p
          id={messageId}
          role={isError ? "alert" : "status"}
          className={`mt-3 text-xs leading-relaxed ${
            isError
              ? isLight
                ? "text-brand"
                : "text-rose-200"
              : isLight
                ? "text-emerald-700"
                : "text-emerald-300"
          }`}
        >
          {state.message}
        </p>
      )}

      <p
        className={`mt-3 text-[9px] leading-relaxed ${
          isLight ? "text-zinc-500" : "text-white/35"
        }`}
      >
        Al suscribirte aceptás nuestros términos y condiciones.
      </p>
    </div>
  );
}
