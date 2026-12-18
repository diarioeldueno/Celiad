"use client";

import { useEffect, useState } from "react";

/**
 * Barra fina de progreso de lectura para la nota. Sigue el avance sobre el
 * cuerpo del artículo y se oculta al imprimir. No invade la navegación porque
 * mide apenas 2 px y queda por debajo del borde superior.
 */
export function ReadingProgress() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      const body = document.querySelector<HTMLElement>("[data-article-body]");
      if (!body) return;

      const rect = body.getBoundingClientRect();
      const start = rect.top + window.scrollY - 96;
      const end = start + rect.height - window.innerHeight + 96;
      const raw = end <= start ? 0 : (window.scrollY - start) / end;
      setProgress(Math.min(1, Math.max(0, raw)));
    };

    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] bg-transparent print:hidden"
    >
      <div
        className="h-full origin-left bg-brand transition-transform duration-150 ease-out"
        style={{ transform: `scaleX(${progress})` }}
      />
    </div>
  );
}
