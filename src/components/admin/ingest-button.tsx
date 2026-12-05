"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { IngestReport } from "@/lib/news-ingest";

export function IngestButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<IngestReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runIngest() {
    setLoading(true);
    setError(null);
    setReport(null);

    try {
      const response = await fetch("/api/admin/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 2 }),
      });
      const payload = (await response.json().catch(() => null)) as
        | (IngestReport & { error?: string })
        | null;

      if (!response.ok || !payload) {
        throw new Error(
          payload?.error ?? "La ingesta no devolvió una respuesta válida.",
        );
      }

      setReport(payload);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "No se pudo completar la ingesta.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex max-w-md flex-col items-stretch gap-2 sm:items-end">
      <button
        type="button"
        onClick={runIngest}
        disabled={loading}
        className="inline-flex items-center justify-center gap-2 border border-ink px-4 py-3 text-[10px] font-bold uppercase tracking-[0.14em] text-ink transition-colors hover:border-brand hover:text-brand disabled:cursor-wait disabled:opacity-60"
      >
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 rounded-full ${
            loading ? "animate-pulse bg-brand" : "bg-emerald-600"
          }`}
        />
        {loading ? "Leyendo feeds y reescribiendo…" : "Ingesta de las últimas 24 h"}
      </button>

      {error && (
        <p
          role="alert"
          className="border-l-2 border-brand bg-brand/5 px-3 py-2 text-left text-[11px] leading-relaxed text-brand"
        >
          {error}
        </p>
      )}

      {report && (
        <div
          role="status"
          className="w-full border border-rule bg-white px-3 py-2.5 text-left text-[11px] leading-relaxed text-zinc-600 shadow-sm"
        >
          <p className="font-semibold text-ink">
            {report.created > 0
              ? `${report.created} ${
                  report.created === 1 ? "nota publicada" : "notas publicadas"
                }`
              : "No se publicaron notas nuevas"}
            {report.skipped > 0 ? ` · ${report.skipped} descartadas` : ""}
            {report.failed > 0 ? ` · ${report.failed} con error` : ""}
          </p>
          <p className="mt-0.5 text-[10px] uppercase tracking-[0.08em] text-zinc-400">
            {report.recentItems} notas de las últimas 24 h · {report.feedsConsulted - report.feedsFailed}/{report.feedsConsulted} feeds
          </p>
          {report.items.length > 0 && (
            <ul className="mt-2 space-y-1">
              {report.items.slice(0, 4).map((item, index) => (
                <li key={`${item.source}-${index}`} className="flex gap-1.5">
                  <span
                    aria-hidden="true"
                    className={
                      item.status === "created"
                        ? "text-emerald-600"
                        : item.status === "skipped"
                          ? "text-zinc-400"
                          : "text-brand"
                    }
                  >
                    {item.status === "created"
                      ? "✓"
                      : item.status === "skipped"
                        ? "–"
                        : "!"}
                  </span>
                  <span className="min-w-0">
                    <span className="line-clamp-2 font-medium text-ink">
                      {item.title}
                    </span>
                    {item.reason && (
                      <span className="block text-[10px] text-zinc-400">
                        {item.reason}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
