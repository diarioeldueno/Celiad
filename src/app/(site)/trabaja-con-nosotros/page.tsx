import type { Metadata } from "next";
import Link from "next/link";
import { InstitutionalHeader } from "@/components/institutional-header";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Trabajá con nosotros",
  description:
    "Búsquedas abiertas y postulaciones espontáneas para sumarte al equipo de Celiad.",
  path: "/trabaja-con-nosotros",
});

const PROFILES = [
  "Periodistas con experiencia en política, economía, justicia, sociedad o deportes.",
  "Editores y editoras capaces de ordenar una agenda y cuidar el estilo de un texto.",
  "Fotógrafos, ilustradores y diseñadores con mirada editorial.",
  "Desarrolladores y especialistas en producto que quieran construir herramientas para una redacción.",
  "Personas para atención de comunidad, newsletters y redes sociales.",
];

const STEPS = [
  {
    title: "Escribinos",
    text: "Mandá tu CV, dos o tres trabajos publicados y una breve nota contando qué te interesa cubrir o construir.",
  },
  {
    title: "Primera conversación",
    text: "Si hay una búsqueda compatible con tu perfil, coordinamos una charla para conocer tu experiencia y expectativas.",
  },
  {
    title: "Prueba práctica",
    text: "Según el área, puede haber una consigna breve, remunerada y acotada, para ver cómo trabajás en un caso real.",
  },
  {
    title: "Incorporación",
    text: "Si avanzamos, acordamos modalidad, dedicación y objetivos. Nos interesa que el equipo crezca con reglas claras.",
  },
];

export default function WorkWithUsPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
      <InstitutionalHeader
        kicker="Institucional"
        title="Trabajá con nosotros"
        intro="Buscamos personas curiosas, rigurosas y con ganas de hacer periodismo útil. No importa tanto el formato del CV como la calidad de lo que producís y las ganas de aprender."
      />

      <section className="mt-10">
        <h2 className="font-serif text-2xl font-bold tracking-tight">
          Perfiles que nos interesan
        </h2>
        <ul className="mt-4 space-y-3">
          {PROFILES.map((profile) => (
            <li
              key={profile}
              className="flex gap-3 text-sm leading-relaxed text-zinc-700"
            >
              <span
                aria-hidden="true"
                className="mt-2 h-1.5 w-1.5 shrink-0 rotate-45 bg-brand"
              />
              {profile}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10 border border-rule bg-white p-6">
        <h2 className="font-serif text-2xl font-bold tracking-tight">
          Búsquedas abiertas
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600">
          No tenemos búsquedas publicadas en este momento. Igual podés enviar
          una postulación espontánea: las leemos y las guardamos para las
          próximas incorporaciones.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <a
            href="mailto:redaccion@celiad.online?subject=Trabaj%C3%A1%20con%20nosotros"
            className="inline-flex bg-brand px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-brand-dark"
          >
            Enviar postulación
          </a>
          <Link
            href="/contacto"
            className="inline-flex border border-rule px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-600 transition-colors hover:border-brand hover:text-brand"
          >
            Usar el formulario
          </Link>
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">
          Asunto sugerido: “Trabajá con nosotros — área de interés”. Adjuntá tus
          trabajos o un enlace a tu portfolio.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="font-serif text-2xl font-bold tracking-tight">
          Cómo es el proceso
        </h2>
        <div className="mt-5 space-y-5">
          {STEPS.map((step, index) => (
            <article
              key={step.title}
              className="grid gap-2 border-l-2 border-rule pl-4 sm:grid-cols-[2rem_1fr]"
            >
              <span className="font-serif text-xl font-bold text-brand">
                {index + 1}
              </span>
              <div>
                <h3 className="font-serif text-lg font-bold text-ink">
                  {step.title}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-zinc-600">
                  {step.text}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <p className="mt-10 border-t border-rule pt-5 text-sm leading-relaxed text-zinc-600">
        Celiad es un espacio libre de discriminación. Valoramos la diversidad de
        trayectorias, miradas y experiencias. Si necesitás alguna adaptación
        durante el proceso, contanos y la coordinamos.
      </p>
    </div>
  );
}
