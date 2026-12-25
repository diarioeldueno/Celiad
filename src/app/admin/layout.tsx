import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { CeliadWordmark } from "@/components/celiad-wordmark";
import { requireAdmin } from "@/lib/admin-auth";
import { getSupabaseConfigStatus } from "@/lib/supabase";
import { logoutAction } from "./auth-actions";

export const metadata: Metadata = {
  title: {
    default: "Panel editorial",
    template: "%s | Panel CELIAD",
  },
  description: "Administración de noticias de CELIAD.",
  robots: { index: false, follow: false },
};

// El panel lee la sesión en el layout. Esta ruta puede bloquear la navegación
// hasta validar el acceso, en lugar de mostrar el panel antes del redirect.
export const instant = false;

function LogoutButton() {
  return (
    <button
      type="submit"
      className="border border-white/25 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white/80 transition-colors hover:border-white/60 hover:bg-white/10 hover:text-white"
    >
      Cerrar sesión
    </button>
  );
}

export default async function AdminLayout({ children }: { children: ReactNode }) {
  // La validación de sesión usa la hora actual. Forzamos el render en cada
  // solicitud para que esa lectura no ocurra durante el prerender.
  await connection();
  await requireAdmin();
  const supabase = getSupabaseConfigStatus();

  return (
    <div className="flex flex-1 flex-col bg-[#f5f3ee]">
      <header className="sticky top-0 z-40 bg-navy text-white shadow-md">
        <div className="mx-auto flex min-h-14 w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <div className="flex items-center gap-4">
            <Link
              href="/admin"
              aria-label="CELIAD, panel editorial"
              className="inline-flex transition-opacity hover:opacity-85"
            >
              <CeliadWordmark
                tone="light"
                className="text-2xl"
                taglineClassName="text-[6px] tracking-[0.18em] sm:text-[6.5px]"
              />
            </Link>
            <span className="hidden border-l border-white/15 pl-4 text-[9px] font-bold uppercase tracking-[0.2em] text-white/45 sm:inline">
              Panel editorial
            </span>
          </div>

          <nav aria-label="Panel" className="flex flex-wrap items-center gap-1">
            <Link
              href="/admin"
              className="px-3 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white/65 transition-colors hover:text-white"
            >
              Noticias
            </Link>
            <Link
              href="/admin/suscriptores"
              className="px-3 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white/65 transition-colors hover:text-white"
            >
              Suscriptores
            </Link>
            <Link
              href="/admin/fuentes"
              className="px-3 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white/65 transition-colors hover:text-white"
            >
              Fuentes IA
            </Link>
            <Link
              href="/admin/contactos"
              className="px-3 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white/65 transition-colors hover:text-white"
            >
              Contactos
            </Link>
            <Link
              href="/admin/redes"
              className="px-3 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white/65 transition-colors hover:text-white"
            >
              Redes
            </Link>
            <Link
              href="/"
              className="px-3 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white/65 transition-colors hover:text-white"
            >
              Ver sitio ↗
            </Link>
            <Link
              href="/admin/nueva"
              className="bg-brand px-3 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-brand-dark"
            >
              Nueva noticia
            </Link>
            <form
              action={logoutAction}
              className="ml-1 flex items-center gap-2 border-l border-white/15 pl-3"
            >
              <span className="hidden text-[9px] font-bold uppercase tracking-[0.14em] text-white/35 sm:inline">
                Sesión iniciada
              </span>
              <LogoutButton />
            </form>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>

      <footer className="border-t border-rule bg-paper">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-5 text-[11px] leading-relaxed text-zinc-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            {supabase.mode === "supabase" ? (
              <>
                Las noticias y los suscriptores se guardan en{" "}
                <code className="text-zinc-700">Supabase</code>.
              </>
            ) : supabase.configured ? (
              <>
                Falta <code className="text-zinc-700">SUPABASE_SERVICE_ROLE_KEY</code>:
                los datos se guardan en <code className="text-zinc-700">data/</code>.
              </>
            ) : (
              <>
                Los datos se guardan en{" "}
                <code className="text-zinc-700">data/news.json</code>,{" "}
                <code className="text-zinc-700">data/subscribers.json</code> y{" "}
                <code className="text-zinc-700">data/newsletter-campaigns.json</code>.
              </>
            )}
          </p>
          <p className="text-zinc-500">
            Acceso protegido con <code className="text-zinc-700">ADMIN_PASSWORD</code>.
            La sesión se cierra al cerrar el navegador.
          </p>
        </div>
      </footer>
    </div>
  );
}
