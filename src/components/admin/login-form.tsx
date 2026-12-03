"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { loginAction, type LoginFormState } from "@/app/login/actions";

type LoginFormProps = {
  configured: boolean;
  next: string;
};

function SubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className="inline-flex w-full items-center justify-center bg-brand px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
    >
      {pending ? "Ingresando…" : "Ingresar al panel"}
    </button>
  );
}

export function LoginForm({ configured, next }: LoginFormProps) {
  const [state, formAction] = useActionState<LoginFormState, FormData>(
    loginAction,
    { next },
  );

  return (
    <form
      key={state.attempt ?? 0}
      action={formAction}
      className="space-y-5"
    >
      <input type="hidden" name="next" value={state.next ?? next} />

      {state.error && (
        <div
          role="alert"
          className="border-l-4 border-brand bg-brand/5 px-4 py-3 text-sm leading-relaxed text-brand"
        >
          {state.error}
        </div>
      )}

      <div>
        <label
          htmlFor="password"
          className="block text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-600"
        >
          Contraseña
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoFocus
          autoComplete="current-password"
          disabled={!configured}
          className="mt-2 w-full border border-rule bg-white px-3 py-2.5 text-sm text-ink shadow-sm placeholder:text-zinc-400 focus:border-brand focus:outline-none focus-visible:ring-1 focus-visible:ring-brand disabled:bg-zinc-100"
          placeholder="Ingresá la contraseña del panel"
        />
      </div>

      <SubmitButton disabled={!configured} />
    </form>
  );
}
