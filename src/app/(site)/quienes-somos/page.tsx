import type { Metadata } from "next";
import Link from "next/link";
import { InstitutionalHeader } from "@/components/institutional-header";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Quiénes somos",
  description:
    "Celiad es un diario digital argentino de política, economía y actualidad. Conocé nuestra misión editorial, cómo nos financiamos, cómo corregimos errores y cómo usamos tecnología.",
  path: "/quienes-somos",
});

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

const TRANSPARENCY = [
  {
    title: "Cómo nos financiamos",
    text: "Celiad se sostiene con publicidad identificada y acuerdos comerciales puntuales. El acceso a las noticias y al newsletter es gratuito, no tenemos aportantes partidarios ni cobramos por publicar coberturas. Los contenidos comerciales van separados de la redacción y se marcan como tales.",
  },
  {
    title: "Correcciones y derecho de réplica",
    text: "Si detectamos un error, lo corregimos y dejamos constancia de la actualización. Cualquier persona o institución mencionada puede pedir una rectificación o ejercer su derecho de réplica escribiendo a la redacción. Revisamos cada pedido y respondemos por el mismo canal.",
  },
  {
    title: "Uso de tecnología e inteligencia artificial",
    text: "Usamos herramientas de automatización e inteligencia artificial como apoyo para clasificar temas, redactar borradores y controlar calidad a partir de fuentes públicas. Antes de publicar aplicamos reglas editoriales estrictas: imagen real, fuentes verificables y un umbral de relevancia. Las notas se firman como Redacción CELIAD y la responsabilidad final es de la dirección editorial.",
  },
  {
    title: "Opinión y publicidad",
    text: "Las columnas de Opinión expresan la mirada de sus autores y no necesariamente la posición editorial del diario. La publicidad nunca se presenta como noticia: si una marca quiere responder a una cobertura, tiene el mismo derecho de réplica que cualquier lector.",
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

      <section aria-labelledby="transparencia-editorial" className="mt-12">
        <div className="border-b border-rule pb-3">
          <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-brand">
            Compromiso con los lectores
          </p>
          <h2
            id="transparencia-editorial"
            className="mt-1 font-serif text-2xl font-bold tracking-tight"
          >
            Transparencia editorial
          </h2>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {TRANSPARENCY.map((item) => (
            <article
              key={item.title}
              className="border border-rule bg-white p-5 shadow-[0_1px_2px_rgba(26,26,26,0.04)]"
            >
              <h3 className="font-serif text-xl font-bold leading-tight text-ink">
                {item.title}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-zinc-600">
                {item.text}
              </p>
            </article>
          ))}
        </div>
        <p className="mt-5 text-sm leading-relaxed text-zinc-600">
          ¿Querés conocer las áreas que sostienen el diario? Mirá{" "}
          <Link
            href="/equipo"
            className="font-semibold text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-brand"
          >
            nuestro equipo
          </Link>{" "}
          o consultá cómo trabajamos con{" "}
          <Link
            href="/publicidad"
            className="font-semibold text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-brand"
          >
            publicidad
          </Link>
          .
        </p>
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
