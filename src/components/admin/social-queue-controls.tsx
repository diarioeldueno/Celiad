"use client";

import { useFormStatus } from "react-dom";
import {
  processSocialQueueAction,
  requeueSocialQueueAction,
} from "@/app/admin/redes/actions";
import type { SocialRequeueTarget } from "@/lib/social-queue";

function PendingButton({
  label,
  pendingLabel,
  disabled = false,
  className,
}: {
  label: string;
  pendingLabel: string;
  disabled?: boolean;
  className: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className={`${className} disabled:cursor-wait disabled:opacity-50`}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}

export function ProcessQueueButtons() {
  const primary =
    "inline-flex items-center justify-center bg-brand px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-brand-dark";
  const secondary =
    "inline-flex items-center justify-center border border-rule bg-white px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-600 transition-colors hover:border-brand hover:text-brand";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <form action={processSocialQueueAction}>
        <input type="hidden" name="mode" value="run" />
        <PendingButton
          label="Procesar cola ahora"
          pendingLabel="Procesando…"
          className={primary}
        />
      </form>
      <form action={processSocialQueueAction}>
        <input type="hidden" name="mode" value="dry" />
        <PendingButton
          label="Simular pasada"
          pendingLabel="Simulando…"
          className={secondary}
        />
      </form>
    </div>
  );
}

export function RequeueButton({
  channel,
  target,
  label,
  disabled = false,
}: {
  channel: "x" | "ig";
  target: SocialRequeueTarget;
  label: string;
  disabled?: boolean;
}) {
  const toneClass =
    target === "failed"
      ? "border-brand/30 bg-white text-brand hover:border-brand hover:bg-brand hover:text-white"
      : "border-rule bg-white text-zinc-600 hover:border-brand hover:text-brand";

  return (
    <form action={requeueSocialQueueAction}>
      <input type="hidden" name="channel" value={channel} />
      <input type="hidden" name="target" value={target} />
      <PendingButton
        label={label}
        pendingLabel="Reencolando…"
        disabled={disabled}
        className={`inline-flex items-center justify-center border px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] transition-colors ${toneClass}`}
      />
    </form>
  );
}
