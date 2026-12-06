import type { ReactNode } from "react";
import { AutoRefresh } from "@/components/auto-refresh";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <a
        href="#contenido"
        className="sr-only fixed left-4 top-4 z-[100] rounded-sm bg-brand px-4 py-2 text-sm font-semibold text-white focus:not-sr-only"
      >
        Saltar al contenido
      </a>

      <AutoRefresh />
      <SiteHeader />

      <main id="contenido" className="flex-1">
        {children}
      </main>

      <SiteFooter />
    </>
  );
}
