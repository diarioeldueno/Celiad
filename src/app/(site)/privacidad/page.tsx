import type { Metadata } from "next";
import Link from "next/link";
import { InstitutionalHeader } from "@/components/institutional-header";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Política de privacidad",
  description:
    "Qué datos recibe Celiad, para qué los usa y cómo podés solicitar su corrección o eliminación.",
  path: "/privacidad",
});

export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
      <InstitutionalHeader
        kicker="Legal"
        title="Política de privacidad"
        intro="Esta política explica qué datos recibe Celiad cuando usás el sitio y cómo los tratamos. Buscamos pedir solo lo necesario y usarlo para lo que fue solicitado."
      />

      <div className="mt-10 space-y-8 text-sm leading-relaxed text-zinc-700">
        <section>
          <h2 className="font-serif text-xl font-bold text-ink">
            1. Datos que recibimos
          </h2>
          <ul className="mt-3 space-y-2">
            <li>
              <strong className="text-ink">Suscripción al newsletter:</strong>{" "}
              tu correo electrónico y la fecha de alta.
            </li>
            <li>
              <strong className="text-ink">Formulario de contacto:</strong>{" "}
              nombre, correo, asunto y mensaje que decidas enviarnos.
            </li>
            <li>
              <strong className="text-ink">Datos técnicos:</strong> el servidor
              puede registrar información básica de la solicitud, como la fecha,
              la ruta visitada y el agente del navegador, para seguridad y
              diagnóstico.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-serif text-xl font-bold text-ink">
            2. Para qué los usamos
          </h2>
          <p className="mt-2">
            Usamos el correo de suscripción para enviar el newsletter y avisos
            relacionados con el servicio. Usamos los datos del formulario para
            responder consultas, corregir información o gestionar postulaciones.
            Los datos técnicos se usan para mantener el sitio funcionando y
            prevenir abusos.
          </p>
          <p className="mt-2">
            No vendemos ni cedemos tus datos personales a terceros para
            publicidad. Podemos usar proveedores técnicos que almacenan la
            información por cuenta nuestra y con obligaciones de
            confidencialidad.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-bold text-ink">
            3. Conservación y seguridad
          </h2>
          <p className="mt-2">
            Conservamos los datos mientras sean necesarios para la finalidad con
            la que fueron enviados o hasta que solicites su eliminación. Aplicamos
            medidas razonables de seguridad, aunque ningún sistema puede
            garantizar una protección absoluta.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-bold text-ink">
            4. Tus derechos
          </h2>
          <p className="mt-2">
            Podés solicitar el acceso, la corrección o la eliminación de tus
            datos personales. También podés darte de baja del newsletter desde el
            enlace de cada envío o escribiéndonos. Para ejercer estos derechos,
            contactanos desde el correo que usaste para registrarte.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-bold text-ink">
            5. Cookies
          </h2>
          <p className="mt-2">
            El sitio puede usar cookies o almacenamiento técnico necesarios para
            recordar la sesión del panel editorial y para el funcionamiento
            básico de los formularios. No usamos cookies publicitarias propias.
            Si en el futuro incorporamos herramientas de medición, actualizaremos
            esta política.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-bold text-ink">
            6. Contacto
          </h2>
          <p className="mt-2">
            Las consultas sobre privacidad se reciben en{" "}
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
            . Podemos actualizar esta política; la versión vigente es la que está
            publicada en esta página.
          </p>
        </section>
      </div>
    </div>
  );
}
