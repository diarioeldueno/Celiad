import Link from "next/link";
import { Suspense } from "react";
import { CeliadLogo } from "@/components/celiad-logo";
import { SiteNav } from "@/components/site-nav";
import { TodayDate } from "@/components/today-date";

function SunIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      className="h-3.5 w-3.5"
    >
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
    </svg>
  );
}

export function SiteHeader() {
  return (
    <header className="bg-white print:hidden">
      <div className="bg-navy text-white">
        <div className="mx-auto flex h-9 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 text-[11px] text-white/65">
            <span className="hidden font-medium tracking-wide text-white/50 md:inline">
              Buenos Aires, Argentina
            </span>
            <span
              aria-hidden="true"
              className="hidden h-3 w-px bg-white/20 md:block"
            />
            <Suspense
              fallback={
                <span
                  aria-hidden="true"
                  className="inline-block h-3 w-32 animate-pulse rounded-sm bg-white/15 sm:w-44"
                />
              }
            >
              <TodayDate />
            </Suspense>
          </div>

          <div className="flex shrink-0 items-center gap-4 text-[10px] font-semibold uppercase tracking-[0.12em]">
            <span className="hidden items-center gap-1.5 text-white/65 md:flex">
              <SunIcon />
              24°C
            </span>
            <Link
              href="/edicion-impresa"
              className="hidden text-white/65 transition-colors hover:text-white lg:inline"
            >
              Edición impresa
            </Link>
            <Link
              href="/newsletters"
              className="hidden text-white/65 transition-colors hover:text-white sm:inline"
            >
              Newsletters
            </Link>
            <Link
              href="/admin"
              className="hidden text-white/65 transition-colors hover:text-white md:inline"
            >
              Admin
            </Link>
            <Link
              href="/newsletters#suscribite"
              className="rounded-sm bg-brand px-2.5 py-1.5 font-bold text-white transition-colors hover:bg-brand-dark"
            >
              Suscribite
            </Link>
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-7xl px-4 pb-5 pt-7 text-center sm:px-6 sm:pb-6 sm:pt-9 lg:px-8">
        <Link
          href="/"
          aria-label="CELIAD, ir a la portada"
          className="inline-block transition-opacity hover:opacity-85"
        >
          <CeliadLogo className="h-16 w-16 sm:h-20 sm:w-20" priority />
        </Link>
        <div className="mx-auto mt-4 flex w-full max-w-md items-center gap-3 text-[9px] font-medium uppercase tracking-[0.28em] text-zinc-500 sm:text-[10px]">
          <span aria-hidden="true" className="h-px flex-1 bg-rule" />
          <span>Periodismo para leer el país</span>
          <span aria-hidden="true" className="h-px flex-1 bg-rule" />
        </div>
      </div>

      <Suspense
        fallback={
          <div
            aria-hidden="true"
            className="h-12 border-y border-rule bg-white"
          />
        }
      >
        <SiteNav />
      </Suspense>
    </header>
  );
}
