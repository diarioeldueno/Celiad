import type { Metadata } from "next";
import Link from "next/link";
import { InstitutionalHeader } from "@/components/institutional-header";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Nuestro equipo",
  description:
    "Cómo se organiza la redacción de Celiad: dirección editorial, coberturas, edición, producto y comunidad.",
  path: "/equipo",
});

const AREAS = [
  {
    title: "Dirección editorial",
    description:
      "Define la agenda del día, cuida el cumplimiento del manual de estilo y toma las decisiones finales de publicación. También atiende correcciones y pedidos de derecho de réplica.",
  },
  {
    title: "Redacción",
    description:
      "Cubre política, economía, internacional, sociedad, cultura, educación, salud, tecnología, ciencia y deportes. Las y los periodistas trabajan por temas y hacen seguimiento de las historias que importan.",
  },
  {
    title: "Edición y fotografía",
    description:
      "Revisa títulos, bajadas y cuerpos; verifica datos y enlaces; y selecciona las imágenes que acompañan cada nota. La edición es la última instancia antes de publicar.",
  },
  {
    title: "Producto y desarrollo",
    description:
      "Mantiene el sitio, la edición impresa, los newsletters y las herramientas internas. Trabaja con la redacción para que la experiencia de lectura sea rápida, accesible y clara.",
  },
  {
    title: "Comunidad y comercial",
    description:
      "Gestiona las suscripciones, las redes sociales, la relación con los lectores y los acuerdos publicitarios. La publicidad se identifica siempre como tal.",
  },
];

export default function TeamPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
      <InstitutionalHeader
        kicker="Institucional"
        title="Nuestro equipo"
        intro="Celiad se hace con una redacción pequeña y un equipo de producto, edición y comunidad que trabaja de forma coordinada. Estas son las áreas que sostienen el diario todos los días."
      />

      <div className="mt-10 space-y-6">
        {AREAS.map((area, index) => (
          <section
            key={area.title}
            className="grid gap-3 border-b border-rule pb-6 sm:grid-cols-[4rem_1fr]"
          >
            <span className="font-serif text-3xl font-bold leading-none text-brand">
              {String(index + 1).padStart(2, "0")}
            </span>
            <div>
              <h2 className="font-serif text-2xl font-bold tracking-tight text-ink">
                {area.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                {area.description}
              </p>
            </div>
          </section>
        ))}
      </div>

      <section className="mt-10 border border-rule bg-white p-6">
        <h2 className="font-serif text-2xl font-bold tracking-tight">
          Las firmas de opinión
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600">
          Las columnas de Opinión expresan la mirada de sus autores y no
          necesariamente la posición editorial del diario. Cada texto se
          identifica con su firma y se edita con las mismas reglas de precisión
          que el resto del contenido.
        </p>
        <Link
          href="/opinion"
          className="mt-4 inline-flex border border-ink px-4 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:border-brand hover:text-brand"
        >
          Leer las columnas
        </Link>
      </section>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/contacto"
          className="inline-flex bg-brand px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-brand-dark"
        >
          Contactar a la redacción
        </Link>
        <Link
          href="/trabaja-con-nosotros"
          className="inline-flex border border-rule bg-white px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-600 transition-colors hover:border-brand hover:text-brand"
        >
          Sumarte al equipo
        </Link>
      </div>
    </div>
  );
}
