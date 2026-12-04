import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { formatArticleDate } from "@/lib/format";
import { getContactMessages } from "@/lib/contact-messages";
import { deleteContactAction } from "./actions";

export const metadata: Metadata = {
  title: "Contactos",
};

type ContactsPageProps = {
  searchParams: Promise<{ eliminado?: string; error?: string }>;
};

const ERROR_MESSAGES: Record<string, string> = {
  "id-invalido": "No se pudo identificar el mensaje que querés eliminar.",
  "no-encontrado": "El mensaje que intentaste eliminar ya no existe.",
};

function ContactsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-24 animate-pulse border border-rule bg-white" />
      <div className="h-64 animate-pulse border border-rule bg-white" />
    </div>
  );
}

async function ContactsContent({ searchParams }: ContactsPageProps) {
  await connection();

  const [messages, params] = await Promise.all([
    getContactMessages(),
    searchParams,
  ]);

  const notice = params.eliminado
    ? "El mensaje se eliminó de la bandeja."
    : null;
  const error = params.error
    ? (ERROR_MESSAGES[params.error] ??
      "Ocurrió un error al procesar la solicitud.")
    : null;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-brand">
            Panel editorial
          </p>
          <h1 className="mt-1 font-serif text-4xl font-bold tracking-tight">
            Contactos
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600">
            Mensajes recibidos desde el formulario público. Se guardan en
            Supabase si la tabla <code>contactos</code> está creada; si no, en{" "}
            <code>data/contactos.json</code>.
          </p>
        </div>
        <div className="border border-rule bg-white px-4 py-3 text-right shadow-sm">
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-400">
            Mensajes
          </p>
          <p className="mt-1 font-serif text-3xl font-bold leading-none text-navy">
            {messages.length}
          </p>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="mt-6 border-l-4 border-emerald-600 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-6 border-l-4 border-brand bg-brand/5 px-4 py-3 text-sm text-brand"
        >
          {error}
        </div>
      )}

      <section className="mt-8 border border-rule bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-4">
          <h2 className="font-serif text-xl font-bold">Bandeja de entrada</h2>
          <Link
            href="/contacto"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500 transition-colors hover:text-brand"
          >
            Ver formulario público ↗
          </Link>
        </div>

        {messages.length === 0 ? (
          <p className="px-5 py-8 text-sm leading-relaxed text-zinc-600">
            Todavía no hay mensajes. Cuando alguien use el formulario de
            contacto, el mensaje va a aparecer acá.
          </p>
        ) : (
          <ul className="divide-y divide-rule">
            {messages.map((message) => (
              <li key={message.id} className="px-5 py-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-serif text-xl font-bold text-ink">
                      {message.subject}
                    </p>
                    <p className="mt-1 text-[11px] text-zinc-500">
                      {message.name} ·{" "}
                      <a
                        href={`mailto:${message.email}?subject=${encodeURIComponent(
                          `Re: ${message.subject}`,
                        )}`}
                        className="text-brand underline decoration-brand/30 underline-offset-4"
                      >
                        {message.email}
                      </a>{" "}
                      · {formatArticleDate(message.createdAt)}
                    </p>
                  </div>
                  <form action={deleteContactAction}>
                    <input type="hidden" name="id" value={message.id} />
                    <button
                      type="submit"
                      className="border border-rule px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-zinc-500 transition-colors hover:border-brand hover:text-brand"
                    >
                      Eliminar
                    </button>
                  </form>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-zinc-700">
                  {message.message}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export default function ContactsPage({ searchParams }: ContactsPageProps) {
  return (
    <Suspense fallback={<ContactsSkeleton />}>
      <ContactsContent searchParams={searchParams} />
    </Suspense>
  );
}
