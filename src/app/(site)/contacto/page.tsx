import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/components/contact-form";
import { InstitutionalHeader } from "@/components/institutional-header";
import { buildPageMetadata } from "@/lib/seo";
import { SOCIAL_LINKS } from "@/lib/site-config";

export const metadata: Metadata = buildPageMetadata({
  title: "Contacto",
  description:
    "Escribinos a la redacción de Celiad: consultas, correcciones, sugerencias, publicidad o postulaciones.",
  path: "/contacto",
});

const REASONS = [
  {
    title: "Redacción",
    text: "Correcciones, sugerencias, envío de información y pedidos de derecho de réplica.",
  },
  {
    title: "Publicidad",
    text: "Consultas comerciales, formatos y propuestas de marcas.",
  },
  {
    title: "Equipo",
    text: "Postulaciones espontáneas y búsquedas abiertas.",
  },
  {
    title: "Suscripciones",
    text: "Problemas con el newsletter o con el alta de tu correo.",
  },
];

export default function ContactPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
      <InstitutionalHeader
        kicker="Institucional"
        title="Contacto"
        intro="La redacción de Celiad lee todos los mensajes. Contanos qué necesitás y te respondemos por correo si hace falta una respuesta."
      />

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_20rem] lg:gap-12">
        <section aria-labelledby="formulario-contacto">
          <h2
            id="formulario-contacto"
            className="font-serif text-2xl font-bold tracking-tight"
          >
            Escribinos
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600">
            Los campos son obligatorios. Si tu mensaje es sobre una nota,
            incluí el enlace para que podamos ubicarla.
          </p>
          <div className="mt-6 border border-rule bg-white p-5 shadow-sm sm:p-6">
            <ContactForm />
          </div>
        </section>

        <aside className="space-y-6">
          <section className="border border-rule bg-sand/70 p-5">
            <h2 className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand">
              Correo directo
            </h2>
            <a
              href="mailto:redaccion@celiad.com.ar"
              className="mt-2 block break-words font-serif text-lg font-bold text-ink underline decoration-rule underline-offset-4 transition-colors hover:text-brand hover:decoration-brand"
            >
              redaccion@celiad.com.ar
            </a>
            <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
              Respondemos de lunes a viernes. Para temas urgentes, aclaralo en
              el asunto.
            </p>
          </section>

          <section className="border border-rule bg-white p-5">
            <h2 className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand">
              Redes
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <a
                  href={SOCIAL_LINKS.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-zinc-700 transition-colors hover:text-brand"
                >
                  Instagram ↗
                </a>
              </li>
              <li>
                <a
                  href={SOCIAL_LINKS.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-zinc-700 transition-colors hover:text-brand"
                >
                  X ↗
                </a>
              </li>
              <li className="text-zinc-500">YouTube · Próximamente</li>
            </ul>
          </section>

          <section className="border border-rule bg-white p-5">
            <h2 className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand">
              Motivos frecuentes
            </h2>
            <ul className="mt-3 space-y-3">
              {REASONS.map((reason) => (
                <li key={reason.title}>
                  <p className="text-sm font-semibold text-ink">
                    {reason.title}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">
                    {reason.text}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <p className="text-[11px] leading-relaxed text-zinc-500">
            Para conocer cómo tratamos tus datos, leé nuestra{" "}
            <Link
              href="/privacidad"
              className="text-brand underline decoration-brand/30 underline-offset-4"
            >
              política de privacidad
            </Link>
            .
          </p>
        </aside>
      </div>
    </div>
  );
}
