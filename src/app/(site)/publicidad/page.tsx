import type { Metadata } from "next";
import Link from "next/link";
import { InstitutionalHeader } from "@/components/institutional-header";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Publicidad",
  description:
    "Formatos publicitarios de Celiad y cómo contactar al equipo comercial.",
  path: "/publicidad",
});

const FORMATS = [
  {
    title: "Display en el sitio",
    text: "Espacios dentro de la portada, las secciones y las notas. Se acuerdan formato, ubicación y período de publicación.",
  },
  {
    title: "Newsletter",
    text: "Menciones o bloques dentro de la edición diaria, siempre identificados como contenido comercial.",
  },
  {
    title: "Contenido de marca",
    text: "Producciones periodísticas o audiovisuales realizadas junto a una marca, con una identificación clara y sin mezclarse con la cobertura editorial.",
  },
  {
    title: "Acciones especiales",
    text: "Coberturas, series o encuentros con una marca. Evaluamos cada propuesta según su afinidad con la línea editorial y su utilidad para los lectores.",
  },
];

export default function AdvertisingPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
      <InstitutionalHeader
        kicker="Institucional"
        title="Publicidad"
        intro="Celiad ofrece espacios para marcas que quieren comunicar en un entorno editorial cuidado. La publicidad se identifica siempre como tal y no condiciona la cobertura periodística."
      />

      <section className="mt-10">
        <h2 className="font-serif text-2xl font-bold tracking-tight">
          Formatos
        </h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {FORMATS.map((format, index) => (
            <article
              key={format.title}
              className="border border-rule bg-white p-5"
            >
              <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-brand">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-1 font-serif text-xl font-bold text-ink">
                {format.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                {format.text}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-10 grid gap-6 sm:grid-cols-2">
        <div>
          <h2 className="font-serif text-2xl font-bold tracking-tight">
            Qué necesitamos para cotizar
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-zinc-700">
            <li>Objetivo de la campaña y público al que querés llegar.</li>
            <li>Formato de interés y fechas estimadas.</li>
            <li>Piezas disponibles o necesidad de producción.</li>
            <li>Presupuesto de referencia, si ya lo tenés.</li>
          </ul>
        </div>
        <div className="border border-rule bg-sand/70 p-5">
          <h2 className="font-serif text-2xl font-bold tracking-tight">
            Hablemos
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600">
            Escribinos a la redacción con el asunto “Publicidad” y te derivamos
            al equipo comercial.
          </p>
          <a
            href="mailto:redaccion@celiad.online?subject=Publicidad"
            className="mt-4 inline-flex bg-brand px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-brand-dark"
          >
            Consulta comercial
          </a>
          <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">
            También podés usar el formulario de contacto y elegir el asunto
            “Publicidad”.
          </p>
        </div>
      </section>

      <section className="mt-10 border-t border-rule pt-6">
        <h2 className="font-serif text-xl font-bold tracking-tight">
          Nuestros límites
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600">
          No publicamos publicidad que se confunda con una noticia, que incluya
          afirmaciones engañosas o que pretenda condicionar una cobertura. Si
          una marca quiere responder a una nota, tiene el mismo derecho de
          réplica que cualquier lector.
        </p>
        <Link
          href="/contacto"
          className="mt-4 inline-flex text-[10px] font-bold uppercase tracking-[0.14em] text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-brand"
        >
          Ir al formulario de contacto
        </Link>
      </section>
    </div>
  );
}
