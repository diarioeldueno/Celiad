"use client";

import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import { sendContactMessageAction } from "@/app/(site)/contacto/actions";
import type { ContactFormState } from "@/lib/contact-types";

const inputClass =
  "w-full border border-rule bg-white px-3 py-2.5 text-sm text-ink shadow-sm placeholder:text-zinc-400 focus:border-brand focus:outline-none focus-visible:ring-1 focus-visible:ring-brand";

const labelClass =
  "block text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-600";

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center justify-center bg-brand px-6 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-brand-dark disabled:cursor-wait disabled:opacity-60"
    >
      {pending ? "Enviando…" : "Enviar mensaje"}
    </button>
  );
}

export function ContactForm() {
  const [state, formAction] = useActionState<ContactFormState, FormData>(
    sendContactMessageAction,
    {},
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state.ok, state.attempt]);

  return (
    <form ref={formRef} action={formAction} className="space-y-5">
      <div className="absolute left-[-9999px] top-auto h-px w-px overflow-hidden">
        <label htmlFor="contact-website">No completar este campo</label>
        <input
          id="contact-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className={labelClass}>
            Nombre
          </label>
          <input
            id="contact-name"
            name="name"
            type="text"
            required
            minLength={2}
            maxLength={80}
            autoComplete="name"
            defaultValue={state.values?.name ?? ""}
            placeholder="Tu nombre"
            className={`${inputClass} mt-2`}
          />
        </div>

        <div>
          <label htmlFor="contact-email" className={labelClass}>
            Correo electrónico
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            required
            maxLength={160}
            autoComplete="email"
            defaultValue={state.values?.email ?? ""}
            placeholder="tu@correo.com"
            className={`${inputClass} mt-2`}
          />
        </div>
      </div>

      <div>
        <label htmlFor="contact-subject" className={labelClass}>
          Asunto
        </label>
        <input
          id="contact-subject"
          name="subject"
          type="text"
          required
          minLength={3}
          maxLength={120}
          defaultValue={state.values?.subject ?? ""}
          placeholder="Consulta, sugerencia, corrección…"
          className={`${inputClass} mt-2`}
        />
      </div>

      <div>
        <label htmlFor="contact-message" className={labelClass}>
          Mensaje
        </label>
        <textarea
          id="contact-message"
          name="message"
          required
          minLength={20}
          maxLength={4000}
          rows={7}
          defaultValue={state.values?.message ?? ""}
          placeholder="Contanos con el mayor detalle posible. Si es sobre una nota, incluí el enlace."
          className={`${inputClass} mt-2 leading-relaxed`}
        />
        <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500">
          No compartas información sensible. Respondemos de lunes a viernes.
        </p>
      </div>

      {state.error && (
        <div
          role="alert"
          className="border-l-4 border-brand bg-brand/5 px-4 py-3 text-sm text-brand"
        >
          {state.error}
        </div>
      )}

      {state.ok && (
        <div
          role="status"
          className="border-l-4 border-emerald-600 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          Recibimos tu mensaje. Gracias por escribirnos; si hace falta una
          respuesta, te vamos a contactar al correo que dejaste.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-5">
        <p className="max-w-sm text-[11px] leading-relaxed text-zinc-500">
          Al enviar aceptás que usemos tus datos solo para responder esta
          consulta.
        </p>
        <SubmitButton />
      </div>
    </form>
  );
}
