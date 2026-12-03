"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  unsubscribeAction,
  type UnsubscribeState,
} from "@/app/newsletter-actions";

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex w-full items-center justify-center bg-brand px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-brand-dark disabled:cursor-wait disabled:opacity-60"
    >
      {pending ? "Procesando…" : "Confirmar baja"}
    </button>
  );
}

export function UnsubscribeForm({ id }: { id: string }) {
  const [state, formAction] = useActionState<UnsubscribeState, FormData>(
    unsubscribeAction,
    {},
  );

  if (state.status === "done") {
    return (
      <div>
        <div
          role="status"
          className="border-l-4 border-emerald-600 bg-emerald-50 px-4 py-4 text-sm leading-relaxed text-emerald-800"
        >
          {state.message}
        </div>
        <div className="mt-6 flex flex-col gap-3">
          <Link
            href="/"
            className="inline-flex items-center justify-center bg-navy px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-navy/90"
          >
            Volver a Celiad
          </Link>
          <Link
            href="/newsletters#suscribite"
            className="text-center text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500 transition-colors hover:text-brand"
          >
            Quiero volver a suscribirme
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction}>
      <input type="hidden" name="id" value={id} />

      {state.status === "error" && state.message && (
        <div
          role="alert"
          className="mb-5 border-l-4 border-brand bg-brand/5 px-4 py-3 text-sm leading-relaxed text-brand"
        >
          {state.message}
        </div>
      )}

      <SubmitButton />

      <Link
        href="/newsletters"
        className="mt-5 block text-center text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500 transition-colors hover:text-brand"
      >
        Mantener mi suscripción
      </Link>
    </form>
  );
}
