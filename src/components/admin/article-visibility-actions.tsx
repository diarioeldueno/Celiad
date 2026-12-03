"use client";

import { useFormStatus } from "react-dom";
import {
  hideFromHomeAction,
  hideFromSectionAction,
  publishToHomeAction,
  publishToSectionAction,
} from "@/app/admin/actions";

type ArticleVisibilityActionsProps = {
  id: string;
  title: string;
  showOnHome: boolean;
  showInSection: boolean;
};

type ActionButtonProps = {
  label: string;
  pendingLabel: string;
  confirmMessage?: string;
  tone?: "muted" | "positive";
};

function ActionButton({
  label,
  pendingLabel,
  confirmMessage,
  tone = "muted",
}: ActionButtonProps) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(event) => {
        if (confirmMessage && !window.confirm(confirmMessage)) {
          event.preventDefault();
        }
      }}
      className={`text-[10px] font-bold uppercase tracking-[0.12em] transition-colors disabled:cursor-wait disabled:opacity-50 ${
        tone === "positive"
          ? "text-emerald-700 hover:text-emerald-800"
          : "text-zinc-400 hover:text-brand"
      }`}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}

function ActionForm({
  action,
  id,
  label,
  pendingLabel,
  confirmMessage,
  tone,
}: ActionButtonProps & {
  action: (formData: FormData) => void | Promise<void>;
  id: string;
}) {
  return (
    <form action={action} className="contents">
      <input type="hidden" name="id" value={id} />
      <ActionButton
        label={label}
        pendingLabel={pendingLabel}
        confirmMessage={confirmMessage}
        tone={tone}
      />
    </form>
  );
}

export function ArticleVisibilityActions({
  id,
  title,
  showOnHome,
  showInSection,
}: ArticleVisibilityActionsProps) {
  return (
    <>
      {showOnHome ? (
        <ActionForm
          action={hideFromHomeAction}
          id={id}
          label="Quitar de portada"
          pendingLabel="Quitando…"
          confirmMessage={`¿Quitar "${title}" de la portada? La nota sigue en el panel y conserva su estado en la sección.`}
        />
      ) : (
        <ActionForm
          action={publishToHomeAction}
          id={id}
          label="Publicar en portada"
          pendingLabel="Publicando…"
          tone="positive"
        />
      )}

      {showInSection ? (
        <ActionForm
          action={hideFromSectionAction}
          id={id}
          label="Quitar de sección"
          pendingLabel="Quitando…"
          confirmMessage={`¿Quitar "${title}" de su sección? La nota sigue en el panel y conserva su estado en la portada.`}
        />
      ) : (
        <ActionForm
          action={publishToSectionAction}
          id={id}
          label="Publicar en sección"
          pendingLabel="Publicando…"
          tone="positive"
        />
      )}
    </>
  );
}
