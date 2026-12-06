"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * La agenda con partidos en vivo se actualiza cada minuto para que el reloj
 * de ESPN no quede congelado. Sin partidos en juego alcanza con un refresco
 * más espaciado.
 */
export function AgendaAutoRefresh({ live }: { live: boolean }) {
  const router = useRouter();

  useEffect(() => {
    const intervalMs = live ? 60_000 : 10 * 60 * 1000;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [live, router]);

  return null;
}
