import type { Metadata } from "next";
import Link from "next/link";
import { InstitutionalHeader } from "@/components/institutional-header";

export const metadata: Metadata = {
  title: "Quiénes somos",
  description:
    "Celiad es un diario digital argentino de política, economía y actualidad. Conocé nuestra misión editorial y cómo trabajamos.",
};

const PRINCIPLES = [
  {
    number: "01",
    title: "Rigor antes que velocidad",
    text: "Cada dato se contrasta con fuentes identificables. Si una información no está confirmada, lo decimos o esperamos. No publicamos rumores como hechos.",
  },
  {
    number: "02",
    title: "Contexto para entender",
    text: "La noticia no termina en el titular. Explicamos antecedentes, consecuencias y términos para que la información sirva más allá de la urgencia del día.",
  },
  {
    number: "03",
    title: "Independencia editorial",
    text: "La publicidad y los acuerdos comerciales se identifican con claridad y no condicionan la cobertura. Las decisiones periodísticas las toma la redacción.",
  },
];

export default function AboutPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
      <InstitutionalHeader
        kicker="Institucional"
        title="Quiénes somos"
        intro="Celiad es un diario digital argentino que cubre política, economía, sociedad, cultura y deportes con una mirada propia. Hacemos periodismo para lectores que quieren entender lo que pasa, no solo enterarse."
      />

      <section className="mt-10 space-y-5 text-[1.0625rem] leading-[1.85] text-zinc-800">
        <p>
          Nacimos con una idea simple: la información pública necesita contexto,
          precisión y tiempo. En un ecosistema saturado de estímulos, elegimos
          contar lo que importa con palabras claras, sin grandilocuencia y sin
          convertir cada noticia en una polémica.
        </p>
        <p>
          Nuestra redacción cubre la agenda política y económica del país, sigue
          de cerca lo que pasa en la región y en el mundo, y presta atención a
          los temas que atraviesan la vida cotidiana: educación, salud, trabajo,
          ambiente, cultura y deportes.
        </p>
      </section>

      <section aria-labelledby="como-trabajamos" className="mt-12">
        <h2
          id="como-trabajamos"
          className="border-b border-rule pb-3 font-serif text-2xl font-bold tracking-tight"
        >
          Cómo trabajamos
        </h2>
        <div className="mt-6 space-y-6">
          {PRINCIPLES.map((principle) => (
            <article
              key={principle.number}
              className="grid gap-3 border-l-2 border-brand pl-4 sm:grid-cols-[3rem_1fr]"
            >
              <span className="font-serif text-2xl font-bold text-brand">
                {principle.number}
              </span>
              <div>
                <h3 className="font-serif text-xl font-bold text-ink">
                  {principle.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">
                  {principle.text}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-12 border border-rule bg-sand/70 p-6">
        <h2 className="font-serif text-2xl font-bold tracking-tight">
          ¿Querés escribirnos?
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600">
          Las correcciones, sugerencias y solicitudes de derecho de réplica son
          bienvenidas. También podés conocer cómo trabajamos o sumarte al
          equipo.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            href="/contacto"
            className="inline-flex bg-brand px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-brand-dark"
          >
            Contacto
          </Link>
          <Link
            href="/equipo"
            className="inline-flex border border-ink px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:border-brand hover:text-brand"
          >
            Nuestro equipo
          </Link>
          <Link
            href="/trabaja-con-nosotros"
            className="inline-flex border border-rule bg-white px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-600 transition-colors hover:border-brand hover:text-brand"
          >
            Trabajá con nosotros
          </Link>
        </div>
      </section>
    </div>
  );
}
