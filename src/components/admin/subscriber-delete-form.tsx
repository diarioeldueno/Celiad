"use client";

import { useFormStatus } from "react-dom";
import { deleteSubscriberAction } from "@/app/admin/suscriptores/actions";

type SubscriberDeleteFormProps = {
  id: string;
  email: string;
};

function DeleteButton({ email }: { email: string }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(event) => {
        const confirmed = window.confirm(
          `¿Eliminar a ${email} de la lista de suscriptores? Dejará de recibir el newsletter.`,
        );

        if (!confirmed) {
          event.preventDefault();
        }
      }}
      className="text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-400 transition-colors hover:text-brand disabled:cursor-wait disabled:opacity-50"
    >
      {pending ? "Eliminando…" : "Eliminar"}
    </button>
  );
}

export function SubscriberDeleteForm({
  id,
  email,
}: SubscriberDeleteFormProps) {
  return (
    <form action={deleteSubscriberAction}>
      <input type="hidden" name="id" value={id} />
      <DeleteButton email={email} />
    </form>
  );
}
