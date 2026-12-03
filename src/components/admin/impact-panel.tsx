"use client";

import {
  analyzeImpact,
  getImpactTone,
} from "@/lib/impact-score";

type ImpactPanelProps = {
  values: {
    title: string;
    excerpt: string;
    body: string;
    image: string;
    category: string;
    breaking: boolean;
  };
};

export function ImpactPanel({ values }: ImpactPanelProps) {
  const report = analyzeImpact(values);
  const tone = getImpactTone(report.level);

  return (
    <section
      aria-live="polite"
      className={`border ${tone.border} ${tone.bg} p-5`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-zinc-500">
            Chequeo de impacto
          </p>
          <h2 className={`mt-1 font-serif text-xl font-bold ${tone.text}`}>
            {tone.label}
          </h2>
        </div>
        <div className="flex items-baseline gap-1">
          <span className={`font-serif text-4xl font-black ${tone.text}`}>
            {report.score}
          </span>
          <span className="text-xs font-semibold text-zinc-400">/100</span>
        </div>
      </div>

      <div className="mt-3 h-1.5 w-full bg-white">
        <div
          className={`h-full ${tone.bar} transition-all duration-300`}
          style={{ width: `${report.score}%` }}
        />
      </div>

      <p className="mt-3 text-sm leading-relaxed text-zinc-700">
        {report.headline}
      </p>

      {report.tips.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {report.tips.map((tip) => (
            <li
              key={tip}
              className="flex gap-2 text-[12px] leading-relaxed text-zinc-600"
            >
              <span aria-hidden="true" className={`font-bold ${tone.text}`}>
                →
              </span>
              {tip}
            </li>
          ))}
        </ul>
      )}

      <details className="mt-4 border-t border-black/5 pt-3">
        <summary className="cursor-pointer text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500 transition-colors hover:text-brand">
          Ver los {report.checks.length} controles
        </summary>
        <ul className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {report.checks.map((item) => (
            <li key={item.id} className="flex items-start gap-2 text-[12px]">
              <span
                aria-hidden="true"
                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center text-[10px] font-bold text-white ${
                  item.status === "good"
                    ? "bg-emerald-600"
                    : item.status === "warn"
                      ? "bg-amber-500"
                      : "bg-brand"
                }`}
              >
                {item.status === "good" ? "✓" : "!"}
              </span>
              <span>
                <span className="font-semibold text-ink">{item.label}</span>
                <span className="block leading-relaxed text-zinc-500">
                  {item.detail}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
