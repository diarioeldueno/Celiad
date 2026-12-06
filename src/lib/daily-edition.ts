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
 * La regla es simple: cada sección tiene que terminar el día con al menos dos
 * notas publicadas. La edición cuenta lo que ya salió, completa los faltantes
 * con la ventana ideal de frescura (3 a 6 horas) y, solo al cierre, acepta
 * notas de hasta 12 horas para no dejar una sección vacía. Si no hay material
 * válido, lo informa: nunca publica una nota sin imagen real o con impacto
 * insuficiente.
 */

export const DAILY_MIN_PER_SECTION = 2 as const;
export const DAILY_SECTIONS: CategoryName[] = CATEGORIES.map(
  (category) => category.name,
);
/** Informes especiales se completa con efemérides y archivo, no con ingesta. */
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
/** Estimación conservadora por nota (artículo + IA + imagen). */
const MS_PER_NOTE = 32_000;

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
    (name) => (counts[name] ?? 0) < DAILY_MIN_PER_SECTION,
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
  for (const name of sections) quotas[name] = DAILY_MIN_PER_SECTION;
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
      { maxAgeMs },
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
        DAILY_SECTIONS.map((name) => [name, DAILY_MIN_PER_SECTION]),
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

  if (missingBefore.length > 0) {
    const remainingNotes = missingBefore.reduce(
      (total, name) =>
        total + Math.max(0, DAILY_MIN_PER_SECTION - (counts[name] ?? 0)),
      0,
    );
    const defaultLimit = mode === "close" ? 6 : 4;
    const timeLimit = Math.max(
      1,
      Math.floor((deadline - Date.now() - 45_000) / MS_PER_NOTE),
    );
    const limit = Math.max(
      1,
      Math.min(
        remainingNotes,
        options.ingestLimit ?? defaultLimit,
        timeLimit,
      ),
    );

    notes.push(
      note(
        "Faltantes",
        `${missingBefore.join(", ")} (ventana ideal de 6 horas, hasta ${limit} notas).`,
      ),
    );

    ingest = await ingestNews({
      limit,
      quotas: quotasFor(missingBefore),
      maxAgeMs: FRESH_WINDOW_MS,
      existing,
      deadline: deadline - 45_000,
    });

    counts = addCreated(counts, ingest);
    notes.push(
      note(
        "Primera pasada",
        `${ingest.created} creadas, ${ingest.skipped} descartadas y ${ingest.failed} con error.`,
      ),
    );

    const stillMissing = missingSections(counts, DAILY_INGEST_SECTIONS);

    if (
      mode === "close" &&
      stillMissing.length > 0 &&
      Date.now() < deadline - 60_000
    ) {
      existing = await getNews();
      const remaining = stillMissing.reduce(
        (total, name) =>
          total + Math.max(0, DAILY_MIN_PER_SECTION - (counts[name] ?? 0)),
        0,
      );
      const timeLimit = Math.max(
        0,
        Math.floor((deadline - Date.now() - 35_000) / MS_PER_NOTE),
      );
      const extendedLimit = Math.min(
        remaining,
        options.ingestLimit ?? 4,
        timeLimit,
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
  } else {
    notes.push(
      note(
        "Secciones",
        "Todas las secciones informativas ya tienen al menos dos notas publicadas hoy.",
      ),
    );
  }

  if (!options.skipEfemerides && specialBefore < DAILY_MIN_PER_SECTION) {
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
    (await getConsensusTopic().catch(() => null));
  existing = await getNews();
  const featured = await featureConsensusTopic({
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

  if (featured) {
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
      DAILY_SECTIONS.map((name) => [name, DAILY_MIN_PER_SECTION]),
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
