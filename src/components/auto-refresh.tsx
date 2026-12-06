"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Refresca los componentes de servidor cada pocos minutos sin recargar la
 * página ni perder el estado del lector. La edición diaria publica sola, así
 * que la portada y las secciones tienen que enterarse sin intervención.
 */
export function AutoRefresh({ intervalMs = 5 * 60 * 1000 }: { intervalMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    if (intervalMs <= 0) return;

    let timer = 0;

    const tick = () => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    };

    const start = () => {
      window.clearInterval(timer);
      timer = window.setInterval(tick, intervalMs);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        router.refresh();
        start();
      }
    };

    start();
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [intervalMs, router]);

  return null;
}
