"use client";

import { useFormStatus } from "react-dom";
import { deleteNewsAction } from "@/app/admin/actions";

type DeleteNewsFormProps = {
  id: string;
  title: string;
  compact?: boolean;
};

function DeleteButton({
  title,
  compact,
}: {
  title: string;
  compact?: boolean;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(event) => {
        const confirmed = window.confirm(
          `¿Eliminar "${title}" de todo el sitio? Se quita de la portada, de su sección, de las listas y de su página de lectura. Esta acción no se puede deshacer.`,
        );

        if (!confirmed) {
          event.preventDefault();
        }
      }}
      className={
        compact
          ? "text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-400 transition-colors hover:text-brand disabled:cursor-wait disabled:opacity-50"
          : "inline-flex items-center justify-center border border-brand px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-brand transition-colors hover:bg-brand hover:text-white disabled:cursor-wait disabled:opacity-50"
      }
    >
      {pending ? "Eliminando…" : "Eliminar de todo"}
    </button>
  );
}

export function DeleteNewsForm({ id, title, compact }: DeleteNewsFormProps) {
  return (
    <form action={deleteNewsAction}>
      <input type="hidden" name="id" value={id} />
      <DeleteButton title={title} compact={compact} />
    </form>
  );
}
