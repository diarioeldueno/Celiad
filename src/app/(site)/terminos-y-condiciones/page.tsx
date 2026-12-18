import type { Metadata } from "next";
import Link from "next/link";
import { InstitutionalHeader } from "@/components/institutional-header";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Términos y condiciones",
  description:
    "Condiciones de uso del sitio de Celiad, propiedad intelectual, enlaces y responsabilidad editorial.",
  path: "/terminos-y-condiciones",
});

export default function TermsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
      <InstitutionalHeader
        kicker="Legal"
        title="Términos y condiciones"
        intro="Estas condiciones regulan el uso del sitio de Celiad. Al navegar o utilizar sus servicios, aceptás estas reglas."
      />

      <div className="mt-10 space-y-8 text-sm leading-relaxed text-zinc-700">
        <section>
          <h2 className="font-serif text-xl font-bold text-ink">
            1. Contenido editorial
          </h2>
          <p className="mt-2">
            Las notas, columnas, imágenes, videos y demás materiales publicados
            en Celiad tienen finalidad informativa. Trabajamos para que sean
            precisos y estén actualizados, pero una información puede cambiar
            después de su publicación. Las correcciones se incorporan cuando
            corresponde y se pueden solicitar desde la página de contacto.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-bold text-ink">
            2. Propiedad intelectual
          </h2>
          <p className="mt-2">
            Los textos, marcas, diseños y producciones originales de Celiad
            están protegidos por la legislación aplicable. Podés citar fragmentos
            con mención de la fuente y un enlace a la nota original. No está
            permitida la reproducción total ni la redistribución comercial sin
            autorización.
          </p>
          <p className="mt-2">
            Las imágenes de terceros se publican con las licencias o
            autorizaciones correspondientes. Si considerás que un material
            vulnera tus derechos, escribinos con los datos necesarios para
            revisarlo.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-bold text-ink">
            3. Uso del sitio
          </h2>
          <p className="mt-2">
            No está permitido intentar interrumpir el funcionamiento del sitio,
            acceder a áreas restringidas sin autorización, extraer datos de forma
            masiva ni utilizar los contenidos para actividades ilícitas. El
            acceso al panel editorial está reservado al personal autorizado.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-bold text-ink">
            4. Enlaces externos
          </h2>
          <p className="mt-2">
            Algunas notas incluyen enlaces a sitios de terceros. No controlamos
            esos contenidos ni sus políticas, y no somos responsables por la
            información que publiquen. Los enlaces se ofrecen como contexto o
            fuente.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-bold text-ink">
            5. Publicidad
          </h2>
          <p className="mt-2">
            Los contenidos comerciales se identifican de forma clara. La
            publicidad no determina la cobertura editorial. Las condiciones de
            cada campaña se acuerdan por separado con el equipo comercial.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-bold text-ink">
            6. Responsabilidad
          </h2>
          <p className="mt-2">
            Celiad no garantiza que el sitio esté disponible de forma
            ininterrumpida ni libre de errores técnicos. Tampoco responde por
            decisiones tomadas a partir de información publicada, sin perjuicio
            de las obligaciones que correspondan por ley.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-bold text-ink">
            7. Cambios y contacto
          </h2>
          <p className="mt-2">
            Podemos actualizar estas condiciones para reflejar cambios en el
            sitio o en la normativa. La versión vigente es la publicada en esta
            página. Las consultas se reciben en{" "}
            <a
              href="mailto:redaccion@celiad.com.ar"
              className="text-brand underline decoration-brand/30 underline-offset-4"
            >
              redaccion@celiad.com.ar
            </a>{" "}
            o en el{" "}
            <Link
              href="/contacto"
              className="text-brand underline decoration-brand/30 underline-offset-4"
            >
              formulario de contacto
            </Link>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
