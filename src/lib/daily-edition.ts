import { CATEGORIES, isCategoryName } from "./categories";
import {
  publishDailyEfemerides,
  type EfemeridesReport,
} from "./daily-efemerides";
import { getDateKey } from "./format";
import {
  EXTENDED_WINDOW_MS,
  FRESH_WINDOW_MS,
  findArticleForTopic,
  getConsensusTopic,
  ingestConsensusTopic,
  ingestNews,
  type CategoryName,
  type ConsensusTopic,
  type IngestItemReport,
  type IngestReport,
} from "./news-ingest";
import { getNews, setFeaturedNews } from "./news";
import type { NewsArticle } from "./news-types";

/**
 * Edición diaria automática.
 *
 * La regla es simple: cada sección informativa tiene que terminar el día con al
 * menos dos notas publicadas; Informes especiales, con una sola efeméride. La
 * edición cuenta lo que ya salió, completa los faltantes con la ventana ideal
 * de frescura (3 a 6 horas) y, solo al cierre, acepta notas de hasta 12 horas
 * para no dejar una sección vacía. Si no hay material válido, lo informa: nunca
 * publica una nota sin imagen real o con impacto insuficiente.
 */

export const DAILY_MIN_PER_SECTION = 2 as const;
/** Informes especiales se cubre con una sola efeméride diaria. */
export const DAILY_MIN_SPECIAL = 1 as const;
export const DAILY_SECTIONS: CategoryName[] = CATEGORIES.map(
  (category) => category.name,
);

function minFor(name: CategoryName) {
  return name === "Informes especiales"
    ? DAILY_MIN_SPECIAL
    : DAILY_MIN_PER_SECTION;
}

/** Informes especiales se completa con una efeméride diaria, no con ingesta. */
export const DAILY_INGEST_SECTIONS: CategoryName[] = DAILY_SECTIONS.filter(
  (name) => name !== "Informes especiales",
);

export type DailyEditionMode = "refresh" | "close";

export type DailyEditionReport = {
  mode: DailyEditionMode;
  dateKey: string;
  startedAt: string;
  finishedAt: string;
  counts: Partial<Record<CategoryName, number>>;
  targets: Partial<Record<CategoryName, number>>;
  missingBefore: CategoryName[];
  missingAfter: CategoryName[];
  ingest: IngestReport | null;
  extendedPass: IngestReport | null;
  efemerides: EfemeridesReport | null;
  consensus: ConsensusTopic | null;
  featured: {
    id: string;
    slug: string;
    title: string;
    topic: string;
    mediaCount: number;
  } | null;
  notes: string[];
};

export type DailyEditionOptions = {
  mode?: DailyEditionMode;
  /** Presupuesto de tiempo para no exceder el límite de la función. */
  timeBudgetMs?: number;
  /** Máximo de notas nuevas en la primera pasada. */
  ingestLimit?: number;
  /** Permite desactivar las efemérides en una corrida de prueba. */
  skipEfemerides?: boolean;
  /** Solo cuenta y reporta: no publica ni consulta fuentes. */
  dryRun?: boolean;
};

const DEFAULT_TIME_BUDGET_MS = 240_000;
/** Estimación conservadora por nota (artículo + imagen + hasta dos reescrituras). */
const MS_PER_NOTE = 55_000;
/** En cada ronda horaria se publican como máximo dos notas nuevas. */
const HOURLY_NOTE_LIMIT = 2;

function todayArticles(articles: NewsArticle[], dateKey: string) {
  return articles.filter(
    (article) =>
      !article.opinion &&
      (article.showOnHome || article.showInSection) &&
      getDateKey(article.publishedAt) === dateKey,
  );
}

/** Cuenta las notas publicadas hoy por sección. */
export function countTodayBySection(
  articles: NewsArticle[],
  dateKey = getDateKey(new Date()),
) {
  const counts: Partial<Record<CategoryName, number>> = {};

  for (const category of DAILY_SECTIONS) counts[category] = 0;

  for (const article of todayArticles(articles, dateKey)) {
    if (!isCategoryName(article.category)) continue;
    counts[article.category] = (counts[article.category] ?? 0) + 1;
  }

  return counts;
}

function missingSections(
  counts: Partial<Record<CategoryName, number>>,
  sections: CategoryName[],
) {
  return sections.filter(
    (name) => (counts[name] ?? 0) < minFor(name),
  );
}

function addCreated(
  counts: Partial<Record<CategoryName, number>>,
  report: IngestReport | null,
) {
  if (!report) return counts;

  for (const [name, amount] of Object.entries(report.createdBySection)) {
    if (!isCategoryName(name) || typeof amount !== "number") continue;
    counts[name] = (counts[name] ?? 0) + amount;
  }

  return counts;
}

function quotasFor(sections: CategoryName[]) {
  const quotas: Partial<Record<CategoryName, number>> = {};
  for (const name of sections) quotas[name] = minFor(name);
  return quotas;
}

/**
 * En una ronda horaria normal se priorizan las secciones que todavía no
 * llegaron al mínimo diario. Solo cuando todas lo alcanzaron se habilitan
 * notas extra para las secciones con más movimiento.
 */
function refreshQuotas(counts: Partial<Record<CategoryName, number>>) {
  const quotas: Partial<Record<CategoryName, number>> = {};
  const missing = DAILY_INGEST_SECTIONS.filter(
    (name) => (counts[name] ?? 0) < DAILY_MIN_PER_SECTION,
  );

  for (const name of DAILY_INGEST_SECTIONS) {
    const current = counts[name] ?? 0;

    if (missing.length === 0) {
      quotas[name] = current + 1;
    } else {
      quotas[name] = missing.includes(name)
        ? DAILY_MIN_PER_SECTION
        : current;
    }
  }

  return quotas;
}

function note(label: string, detail: string) {
  return `${label}: ${detail}`;
}

function reportFromConsensus(
  topic: ConsensusTopic | null,
  articles: NewsArticle[],
  dateKey: string,
) {
  if (!topic) return null;
  const candidates = todayArticles(articles, dateKey).filter(
    (article) => article.category !== "Informes especiales",
  );
  return findArticleForTopic(candidates, topic.topic);
}

async function featureConsensusTopic(options: {
  topic: ConsensusTopic | null;
  existing: NewsArticle[];
  dateKey: string;
  deadline: number;
  allowIngest: boolean;
  maxAgeMs: number;
}) {
  const { topic, existing, dateKey, deadline, allowIngest, maxAgeMs } = options;
  if (!topic) return null;

  let match = reportFromConsensus(topic, existing, dateKey);
  let articles = existing;

  if (!match && allowIngest && Date.now() < deadline - 70_000) {
    const result: IngestItemReport = await ingestConsensusTopic(
      topic,
      articles,
      { maxAgeMs, deadline },
    );

    if (result.status === "created" && result.slug) {
      articles = await getNews();
      const created = articles.find((article) => article.slug === result.slug);
      if (created) match = { article: created, score: 1 };
    }
  }

  if (!match) return null;

  const featured = await setFeaturedNews(match.article.id);
  if (!featured) return null;

  return {
    id: featured.id,
    slug: featured.slug,
    title: featured.title,
    topic: topic.topic,
    mediaCount: topic.mediaCount,
  };
}

/** Orden editorial para elegir la principal cuando el consenso no se puede cubrir. */
const FEATURED_CATEGORY_ORDER: CategoryName[] = [
  "Política",
  "Economía",
  "Internacional",
  "Sociedad",
  "Deportes",
  "Cultura",
  "Educación",
  "Salud",
  "Tecnología",
  "Ciencia",
];

async function featureFallbackArticle(
  articles: NewsArticle[],
  dateKey: string,
) {
  const candidates = todayArticles(articles, dateKey).filter(
    (article) => article.category !== "Informes especiales",
  );

  if (candidates.length === 0) return null;

  const rank = new Map<string, number>(
    FEATURED_CATEGORY_ORDER.map((name, index) => [name, index]),
  );
  const sorted = [...candidates].sort((a, b) => {
    const rankA = rank.get(a.category) ?? FEATURED_CATEGORY_ORDER.length;
    const rankB = rank.get(b.category) ?? FEATURED_CATEGORY_ORDER.length;
    return rankA - rankB || b.publishedAt.localeCompare(a.publishedAt);
  });
  const chosen = sorted[0];
  const featured = await setFeaturedNews(chosen.id);
  if (!featured) return null;

  return {
    id: featured.id,
    slug: featured.slug,
    title: featured.title,
    topic: "Selección editorial",
    mediaCount: 0,
  };
}

export async function runDailyEdition(
  options: DailyEditionOptions = {},
): Promise<DailyEditionReport> {
  const mode = options.mode ?? "refresh";
  const startedAt = new Date().toISOString();
  const startedMs = Date.now();
  const dateKey = getDateKey(new Date(startedMs));
  const timeBudgetMs = Math.max(
    60_000,
    Math.min(280_000, options.timeBudgetMs ?? DEFAULT_TIME_BUDGET_MS),
  );
  const deadline = startedMs + timeBudgetMs;
  const notes: string[] = [];

  let existing = await getNews();
  let counts = countTodayBySection(existing, dateKey);
  const missingBefore = missingSections(counts, DAILY_INGEST_SECTIONS);
  const specialBefore = counts["Informes especiales"] ?? 0;

  let ingest: IngestReport | null = null;
  let extendedPass: IngestReport | null = null;
  let efemerides: EfemeridesReport | null = null;

  if (options.dryRun) {
    const missingAfter = missingSections(counts, DAILY_SECTIONS);

    return {
      mode,
      dateKey,
      startedAt,
      finishedAt: new Date().toISOString(),
      counts,
      targets: Object.fromEntries(
        DAILY_SECTIONS.map((name) => [name, minFor(name)]),
      ) as Partial<Record<CategoryName, number>>,
      missingBefore,
      missingAfter,
      ingest: null,
      extendedPass: null,
      efemerides: null,
      consensus: null,
      featured: null,
      notes: [
        note(
          "Simulación",
          missingAfter.length > 0
            ? `Faltan ${missingAfter.join(", ")}.`
            : "Todas las secciones están completas.",
        ),
      ],
    };
  }

  const closeMode = mode === "close";
  const needsMinimums = missingBefore.length > 0;
  const shouldIngest = needsMinimums || !closeMode;

  if (shouldIngest) {
    const quotas = needsMinimums
      ? quotasFor(missingBefore)
      : refreshQuotas(counts);
    const desired = needsMinimums
      ? missingBefore.reduce(
          (total, name) =>
            total + Math.max(0, DAILY_MIN_PER_SECTION - (counts[name] ?? 0)),
          0,
        )
      : HOURLY_NOTE_LIMIT;
    const defaultLimit = needsMinimums
      ? closeMode
        ? 6
        : 4
      : HOURLY_NOTE_LIMIT;
    const timeLimit = Math.max(
      0,
      Math.floor((deadline - Date.now() - 45_000) / MS_PER_NOTE),
    );
    const limit = Math.min(
      desired,
      options.ingestLimit ?? defaultLimit,
      timeLimit,
    );

    if (limit > 0) {
      notes.push(
        needsMinimums
          ? note(
              "Faltantes",
              `${missingBefore.join(", ")} (ventana ideal de 6 horas, hasta ${limit} notas).`,
            )
          : note(
              "Ronda horaria",
              `Hasta ${limit} notas nuevas, con prioridad argentina y ventana de 6 horas.`,
            ),
      );

      ingest = await ingestNews({
        limit,
        quotas,
        maxAgeMs: FRESH_WINDOW_MS,
        existing,
        deadline: deadline - 45_000,
      });

      counts = addCreated(counts, ingest);
      notes.push(
        note(
          needsMinimums ? "Primera pasada" : "Ronda horaria",
          `${ingest.created} creadas, ${ingest.skipped} descartadas y ${ingest.failed} con error.`,
        ),
      );

      if (needsMinimums) {
        const stillMissing = missingSections(counts, DAILY_INGEST_SECTIONS);

        if (
          closeMode &&
          stillMissing.length > 0 &&
          Date.now() < deadline - 60_000
        ) {
          existing = await getNews();
          const remaining = stillMissing.reduce(
            (total, name) =>
              total +
              Math.max(0, DAILY_MIN_PER_SECTION - (counts[name] ?? 0)),
            0,
          );
          const extendedTimeLimit = Math.max(
            0,
            Math.floor((deadline - Date.now() - 35_000) / MS_PER_NOTE),
          );
          const extendedLimit = Math.min(
            remaining,
            options.ingestLimit ?? 4,
            extendedTimeLimit,
          );

          if (extendedLimit > 0) {
            notes.push(
              note(
                "Cierre",
                `Segunda pasada de hasta 12 horas para ${stillMissing.join(", ")}.`,
              ),
            );

            extendedPass = await ingestNews({
              limit: extendedLimit,
              quotas: quotasFor(stillMissing),
              maxAgeMs: EXTENDED_WINDOW_MS,
              existing,
              deadline: deadline - 35_000,
            });

            counts = addCreated(counts, extendedPass);
            notes.push(
              note(
                "Segunda pasada",
                `${extendedPass.created} creadas, ${extendedPass.skipped} descartadas y ${extendedPass.failed} con error.`,
              ),
            );
          }
        }
      }
    } else {
      notes.push(
        note(
          "Ingesta",
          "No hay tiempo suficiente en esta corrida para abrir una nota nueva.",
        ),
      );
    }
  } else {
    notes.push(
      note(
        "Cierre",
        "Todas las secciones informativas ya tienen al menos dos notas publicadas hoy; no se agregan notas extra en el cierre.",
      ),
    );
  }

  if (!options.skipEfemerides && specialBefore < DAILY_MIN_SPECIAL) {
    existing = await getNews();

    if (Date.now() < deadline - 40_000) {
      efemerides = await publishDailyEfemerides({ existing });

      if (efemerides.created > 0) {
        counts["Informes especiales"] =
          (counts["Informes especiales"] ?? 0) + efemerides.created;
      }

      notes.push(
        note(
          "Efemérides",
          `${efemerides.created} creadas, ${efemerides.skipped} ya publicadas o descartadas y ${efemerides.failed} con error.`,
        ),
      );
    } else {
      notes.push(
        note(
          "Efemérides",
          "No se generaron por falta de tiempo en esta corrida; se reintentan en la próxima.",
        ),
      );
    }
  }

  // La nota principal surge del tema que repiten más medios distintos. Si la
  // nota todavía no existe, la edición la busca en la fuente del consenso.
  const consensus =
    ingest?.consensus ??
    extendedPass?.consensus ??
    (await getConsensusTopic({
      maxAgeMs: mode === "close" ? EXTENDED_WINDOW_MS : FRESH_WINDOW_MS,
    }).catch(() => null));
  existing = await getNews();
  let featured = await featureConsensusTopic({
    topic: consensus,
    existing,
    dateKey,
    deadline,
    allowIngest: mode === "close" || (consensus?.mediaCount ?? 0) >= 4,
    maxAgeMs: mode === "close" ? EXTENDED_WINDOW_MS : FRESH_WINDOW_MS,
  }).catch((error) => {
    notes.push(
      note(
        "Portada",
        `No se pudo marcar la nota principal: ${
          error instanceof Error ? error.message : "error desconocido"
        }.`,
      ),
    );
    return null;
  });

  if (!featured) {
    // Ningún tema de consenso se puede representar con una nota publicada.
    // La portada no puede quedar sin principal ni conservar una nota vieja:
    // se elige la mejor nota del día por jerarquía editorial.
    existing = await getNews();
    featured = await featureFallbackArticle(existing, dateKey).catch(() => null);

    if (featured) {
      notes.push(
        note(
          "Portada",
          `"${featured.title}" queda como principal por selección editorial: el consenso de medios no tenía una nota publicada que lo representara.`,
        ),
      );
    }
  }

  if (featured && featured.mediaCount > 0) {
    notes.push(
      note(
        "Portada",
        `"${featured.title}" queda como principal: el tema aparece en ${featured.mediaCount} medios.`,
      ),
    );
  } else if (consensus) {
    notes.push(
      note(
        "Portada",
        `El tema de consenso ("${consensus.topic}") todavía no tiene una nota publicada que lo represente.`,
      ),
    );
  }

  counts = countTodayBySection(await getNews(), dateKey);
  const missingAfter = missingSections(counts, DAILY_SECTIONS);

  if (missingAfter.length > 0) {
    notes.push(
      note(
        "Pendientes",
        `Sin completar: ${missingAfter.join(", ")}. No se publicaron notas sin imagen real o con impacto menor o igual a 90.`,
      ),
    );
  }

  return {
    mode,
    dateKey,
    startedAt,
    finishedAt: new Date().toISOString(),
    counts,
    targets: Object.fromEntries(
      DAILY_SECTIONS.map((name) => [name, minFor(name)]),
    ) as Partial<Record<CategoryName, number>>,
    missingBefore,
    missingAfter,
    ingest,
    extendedPass,
    efemerides,
    consensus,
    featured,
    notes,
  };
}

/** Solo para pruebas: expone los conteos sin ejecutar la edición. */
export const dailyEditionInternals = {
  todayArticles,
  missingSections,
  quotasFor,
  initialCounts: countTodayBySection,
};
