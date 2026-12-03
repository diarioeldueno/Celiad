import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { UnsubscribeForm } from "@/components/newsletter-unsubscribe-form";
import { getSubscriberById } from "@/lib/subscribers";

export const metadata: Metadata = {
  title: "Darme de baja",
  robots: { index: false, follow: false },
};

type UnsubscribePageProps = {
  params: Promise<{ id: string }>;
};

function maskEmail(email: string) {
  const [user, domain] = email.split("@");
  if (!user || !domain) return email;

  const visibleStart = user.slice(0, 1);
  const visibleEnd = user.length > 2 ? user.slice(-1) : "";
  return `${visibleStart}***${visibleEnd}@${domain}`;
}

function UnsubscribeSkeleton() {
  return (
    <div className="mx-auto w-full max-w-lg px-4 py-16 sm:px-6">
      <div className="h-96 animate-pulse border border-rule bg-white shadow-sm" />
    </div>
  );
}

async function UnsubscribeContent({ params }: UnsubscribePageProps) {
  const { id } = await params;
  await connection();

  const subscriber = await getSubscriberById(id);

  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-12 sm:px-6 sm:py-16">
      <div className="text-center">
        <Link
          href="/"
          className="inline-block font-serif text-4xl font-black leading-none tracking-[-0.06em] text-ink transition-colors hover:text-navy"
        >
          CELIAD<span className="text-brand">.</span>
        </Link>
        <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.22em] text-brand">
          Newsletter
        </p>
      </div>

      <div className="mt-8 border-t-4 border-brand bg-white p-6 shadow-sm sm:p-8">
        {subscriber ? (
          <>
            <h1 className="font-serif text-3xl font-bold tracking-tight">
              Darte de baja
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-zinc-600">
              Vas a dejar de recibir <strong>La mañana de Celiad</strong> en{" "}
              <span className="break-all font-semibold text-ink">
                {maskEmail(subscriber.email)}
              </span>
              . No hace falta explicar nada: podés volver a suscribirte cuando
              quieras.
            </p>

            <div className="mt-6">
              <UnsubscribeForm id={subscriber.id} />
            </div>
          </>
        ) : (
          <>
            <h1 className="font-serif text-3xl font-bold tracking-tight">
              Este enlace ya no está activo
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-zinc-600">
              Es posible que ya te hayas dado de baja o que el enlace esté
              incompleto. Si todavía recibís el newsletter y querés darte de
              baja, escribinos a{" "}
              <a
                href="mailto:redaccion@celiad.com.ar"
                className="font-semibold text-brand underline-offset-4 hover:underline"
              >
                redaccion@celiad.com.ar
              </a>
              .
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <Link
                href="/newsletters"
                className="inline-flex items-center justify-center bg-navy px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-navy/90"
              >
                Ir a los newsletters
              </Link>
              <Link
                href="/"
                className="text-center text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500 transition-colors hover:text-brand"
              >
                Volver a la portada
              </Link>
            </div>
          </>
        )}
      </div>

      <p className="mt-6 text-center text-[10px] leading-relaxed text-zinc-400">
        Este enlace es personal. Si no solicitaste la baja, podés cerrar la
        página sin confirmar.
      </p>
    </div>
  );
}

export default function UnsubscribePage({ params }: UnsubscribePageProps) {
  return (
    <Suspense fallback={<UnsubscribeSkeleton />}>
      <UnsubscribeContent params={params} />
    </Suspense>
  );
}
