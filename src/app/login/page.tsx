import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { LoginForm } from "@/components/admin/login-form";
import {
  isAdminAuthenticated,
  isAdminPasswordConfigured,
  usesDevelopmentPassword,
} from "@/lib/admin-auth";

export const metadata: Metadata = {
  title: "Acceso al panel",
  robots: { index: false, follow: false },
};

type LoginPageProps = {
  searchParams: Promise<{
    next?: string;
    cerrada?: string;
  }>;
};

function LoginSkeleton() {
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="h-96 w-full max-w-md animate-pulse border border-rule bg-white shadow-sm" />
    </div>
  );
}

async function LoginContent({ searchParams }: LoginPageProps) {
  await connection();

  if (await isAdminAuthenticated()) {
    redirect("/admin");
  }

  const params = await searchParams;
  const next = params.next?.startsWith("/admin") ? params.next : "/admin";
  const configured = isAdminPasswordConfigured();
  const developmentHint = usesDevelopmentPassword();

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
      <div className="w-full max-w-md">
        <div className="text-center">
          <Link
            href="/"
            className="inline-block font-serif text-4xl font-black leading-none tracking-[-0.06em] text-ink transition-colors hover:text-navy"
          >
            CELIAD<span className="text-brand">.</span>
          </Link>
          <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.22em] text-brand">
            Panel editorial
          </p>
        </div>

        <div className="mt-8 border-t-4 border-brand bg-white p-6 shadow-sm sm:p-8">
          <h1 className="font-serif text-3xl font-bold tracking-tight">
            Acceso restringido
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600">
            Ingresá la contraseña del panel para administrar noticias,
            suscriptores y envíos del newsletter.
          </p>

          {params.cerrada && (
            <div
              role="status"
              className="mt-5 border-l-4 border-emerald-600 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
            >
              Sesión cerrada correctamente.
            </div>
          )}

          {!configured && (
            <div
              role="alert"
              className="mt-5 border-l-4 border-brand bg-brand/5 px-4 py-3 text-sm leading-relaxed text-brand"
            >
              Falta configurar <code>ADMIN_PASSWORD</code> en el entorno. Sin
              esa variable el acceso queda deshabilitado en producción.
            </div>
          )}

          {developmentHint && (
            <div className="mt-5 border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">
              Modo desarrollo: como <code>ADMIN_PASSWORD</code> no está
              definida, usá la contraseña local{" "}
              <code className="font-bold">celiad-dev</code>.
            </div>
          )}

          <div className="mt-6">
            <LoginForm configured={configured} next={next} />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-4 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400">
          <Link href="/" className="transition-colors hover:text-brand">
            ← Volver al sitio
          </Link>
          <span>Acceso privado</span>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <Suspense fallback={<LoginSkeleton />}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}
