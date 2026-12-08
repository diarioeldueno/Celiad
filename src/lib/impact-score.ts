import { getArticlePlainText, parseNewsBody } from "./news-content";
import { isRealNewsImage } from "./news-image";
import {
  ARGENTINA_PATTERN,
  GLOBAL_PATTERN,
  normalizeCategoryText,
} from "./news-category";

export type ImpactStatus = "good" | "warn" | "bad";

export type ImpactCheck = {
  id: string;
  label: string;
  detail: string;
  status: ImpactStatus;
  points: number;
  max: number;
};

export type ImpactReport = {
  score: number;
  level: "alto" | "medio" | "bajo";
  headline: string;
  checks: ImpactCheck[];
  tips: string[];
};

export type ImpactInput = {
  title: string;
  excerpt: string;
  body: string;
  image: string;
  category: string;
  breaking: boolean;
  sources?: { url: string }[];
  publishedAt?: string;
  /** Mínimo de palabras para considerar completo el cuerpo. */
  minBodyWords?: number;
};

/** Umbral editorial: solo se publica automáticamente por encima de 90. */
export const AUTO_PUBLISH_MIN_SCORE = 90;

const STRONG_WORDS = [
  "urgente",
  "exclusivo",
  "récord",
  "record",
  "crisis",
  "renuncia",
  "renunció",
  "aumento",
  "suba",
  "caída",
  "cayó",
  "acuerdo",
  "conflicto",
  "denuncia",
  "investigación",
  "alerta",
  "histórico",
  "inédito",
  "polémica",
  "escándalo",
  "millones",
  "dólar",
  "inflación",
  "paro",
  "elecciones",
  "ley",
  "veto",
  "fallo",
  "sentencia",
  "gol",
  "final",
  "guerra",
  "ataque",
  "detención",
  "designación",
  "resolución",
  "efemérides",
  "aniversario",
  "homenaje",
  "descubrimiento",
  "nacimientos",
  "fallecimientos",
  "figuras",
  "archivo",
];

const PUBLIC_INTEREST_PATTERN =
  /gobierno|presidente|ministro|congreso|senado|diputad|ley|elecci[oó]n|d[oó]lar|inflaci[oó]n|econom[ií]a|salario|jubilad|tarifa|impuesto|pobreza|desempleo|justicia|juez|fiscal|seguridad|guerra|conflicto|salud|hospital|vacuna|educaci[oó]n|universidad|docente|ciencia|tecnolog[ií]a|inteligencia artificial|cultura|efem[eé]rides|aniversario|historia|nacimientos|fallecimientos|figuras|archivo|selecci[oó]n|messi|mundial|libertadores|river|boca|racing|independiente/i;

const ATTRIBUTION_PATTERN =
  /seg[uú]n|de acuerdo con|inform[oó]|confirm[oó]|asegur[oó]|sostuvo|datos de|datos del|ministerio|indec|informe|comunicado|resoluci[oó]n|bolet[ií]n oficial|documento|fuentes oficiales|autoridades|organismo/i;

function countWords(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

function scoreCheck(
  id: string,
  label: string,
  points: number,
  max: number,
  good: string,
  bad: string,
  status?: ImpactStatus,
): ImpactCheck {
  const resolvedStatus: ImpactStatus =
    status ?? (points >= max ? "good" : points <= 0 ? "bad" : "warn");

  return {
    id,
    label,
    detail: points >= max ? good : bad,
    status: resolvedStatus,
    points,
    max,
  };
}

function check(
  id: string,
  label: string,
  condition: (value: number) => boolean,
  value: number,
  max: number,
  good: string,
  bad: string,
): ImpactCheck {
  return scoreCheck(
    id,
    label,
    condition(value) ? max : 0,
    max,
    good,
    bad,
    condition(value) ? "good" : value === 0 ? "bad" : "warn",
  );
}

/**
 * Analiza una nota con reglas editoriales simples y deterministas. No usa IA:
 * sirve como semáforo inmediato mientras se escribe, como filtro de la ingesta
 * automática y como registro de por qué una nota quedó fuera de publicación.
 *
 * La escala es 0-100. Las notas automáticas solo se publican con score > 90.
 */
export function analyzeImpact(input: ImpactInput): ImpactReport {
  const title = input.title.trim();
  const excerpt = input.excerpt.trim();
  const titleLength = title.length;
  const excerptLength = excerpt.length;
  const minBodyWords = input.minBodyWords ?? 500;

  const blocks = parseNewsBody(input.body).document.blocks;
  const plainBody = getArticlePlainText(input.body);
  const bodyWords = countWords(plainBody);
  const paragraphCount = blocks.filter(
    (block) => block.type === "paragraph" && block.text.trim(),
  ).length;
  const headingCount = blocks.filter(
    (block) => block.type === "heading" && block.text.trim(),
  ).length;
  const hasQuote = blocks.some((block) => block.type === "quote");
  const yearMatches = plainBody.match(/\b(?:1[0-9]{3}|20[0-9]{2})\b/g) ?? [];
  const lowered = normalizeCategoryText(`${title} ${excerpt}`);
  const normalizedBody = normalizeCategoryText(plainBody);
  const strongHits = STRONG_WORDS.filter((word) =>
    lowered.includes(normalizeCategoryText(word)),
  );
  const hasNumber = /\d/.test(title);
  const hasAttribution =
    hasQuote ||
    ATTRIBUTION_PATTERN.test(plainBody) ||
    (input.category === "Informes especiales" && yearMatches.length >= 3);
  const validSources = (input.sources ?? []).filter((source) =>
    /^https?:\/\//i.test(source.url?.trim() ?? ""),
  ).length;
  const argentinaRelevant =
    ARGENTINA_PATTERN.test(normalizeCategoryText(`${title} ${excerpt} ${plainBody.slice(0, 1_500)}`)) ||
    input.category === "Informes especiales";
  const globalRelevant = GLOBAL_PATTERN.test(lowered) || GLOBAL_PATTERN.test(normalizedBody);
  const argentinaPoints = argentinaRelevant
    ? 10
    : input.category === "Internacional"
      ? globalRelevant
        ? 8
        : 6
      : 4;

  const checks: ImpactCheck[] = [
    check(
      "title-length",
      "Título con extensión periodística",
      (value) => value >= 45 && value <= 110,
      titleLength,
      8,
      "Tiene un largo adecuado para portada y redes.",
      titleLength === 0
        ? "Todavía no hay título."
        : "Buscá entre 45 y 110 caracteres: más corto pierde contexto, más largo se corta.",
    ),
    scoreCheck(
      "title-data",
      "Dato concreto en el título",
      hasNumber ? 10 : 0,
      10,
      "Incluye una cifra, fecha o dato verificable.",
      "Sumá un dato concreto (monto, cantidad, fecha) para que sea más atractivo.",
      hasNumber ? "good" : "warn",
    ),
    scoreCheck(
      "title-interest",
      "Interés público",
      strongHits.length > 0 || PUBLIC_INTEREST_PATTERN.test(lowered) ? 10 : 0,
      10,
      strongHits.length > 0
        ? `Usa términos de interés público (${strongHits.slice(0, 3).join(", ")}).`
        : "El hecho tiene valor de actualidad para el lector argentino.",
      "El título no anticipa un hecho de interés público concreto.",
      strongHits.length > 0 || PUBLIC_INTEREST_PATTERN.test(lowered)
        ? "good"
        : "warn",
    ),
    check(
      "excerpt",
      "Bajada que completa la información",
      (value) => value >= 140 && value <= 360,
      excerptLength,
      8,
      "La bajada explica el contexto sin repetir el título.",
      "Escribí una bajada de 140 a 360 caracteres con el qué, el quién y el porqué.",
    ),
    check(
      "body-size",
      "Cuerpo con desarrollo suficiente",
      (value) => value >= minBodyWords,
      bodyWords,
      14,
      "La nota tiene material para sostener la lectura.",
      bodyWords === 0
        ? "Todavía no hay cuerpo."
        : `Menos de ${minBodyWords} palabras suele quedarse corto para una noticia completa.`,
    ),
    scoreCheck(
      "structure",
      "Pirámide invertida y subtítulos",
      paragraphCount >= 4 && headingCount >= 2 ? 10 : 0,
      10,
      "El texto está dividido en párrafos y subtítulos informativos.",
      "Necesita al menos cuatro párrafos y dos subtítulos para ordenar la lectura.",
      paragraphCount >= 4 && headingCount >= 2 ? "good" : "warn",
    ),
    scoreCheck(
      "attribution",
      "Datos duros y atribución",
      hasAttribution ? 10 : 0,
      10,
      "Incluye atribución, documentos o datos verificables.",
      "Faltan atribuciones o datos duros: atribuí a organismos, documentos o fuentes concretas.",
      hasAttribution ? "good" : "warn",
    ),
    scoreCheck(
      "sources",
      "Fuente verificable",
      validSources > 0 ? 8 : 0,
      8,
      "La nota conserva el enlace de la fuente consultada.",
      "No hay una URL de fuente válida guardada con la nota.",
      validSources > 0 ? "good" : "bad",
    ),
    scoreCheck(
      "image",
      "Imagen real de la noticia",
      isRealNewsImage(input.image) ? 12 : 0,
      12,
      "La imagen principal es real y está vinculada a la noticia.",
      "Falta una imagen real: no se aceptan placeholders, logos ni stock genérico.",
      isRealNewsImage(input.image) ? "good" : "bad",
    ),
    scoreCheck(
      "argentina",
      "Relevancia para el lector argentino",
      argentinaPoints,
      10,
      argentinaRelevant
        ? "El hecho tiene eje argentino o valor de archivo para CELIAD."
        : "El hecho es internacional pero conserva interés para el lector argentino.",
      "El hecho no tiene un eje argentino claro ni una conexión internacional relevante.",
      argentinaPoints >= 7 ? "good" : "warn",
    ),
  ];

  if (input.breaking) {
    checks.push({
      id: "breaking",
      label: "Marcada como último momento",
      detail:
        "Se mostrará con alerta durante 24 horas desde la publicación.",
      status: "good",
      points: 0,
      max: 0,
    });
  }

  const earned = checks.reduce((total, item) => total + item.points, 0);
  const possible = checks.reduce((total, item) => total + item.max, 0);
  const score = Math.max(
    0,
    Math.min(100, Math.round((earned / Math.max(1, possible)) * 100)),
  );

  const level: ImpactReport["level"] =
    score > AUTO_PUBLISH_MIN_SCORE
      ? "alto"
      : score >= 70
        ? "medio"
        : "bajo";

  const headline =
    level === "alto"
      ? "Nota de alto impacto: supera el umbral de 90 y puede publicarse automáticamente."
      : level === "medio"
        ? "Nota correcta, pero todavía no supera el umbral de 90 para publicarse sola."
        : "Todavía no despega: necesita más información, imagen real o recursos.";

  const tips = checks
    .filter((item) => item.status !== "good" && item.max > 0)
    .slice(0, 4)
    .map((item) => item.detail);

  return { score, level, headline, checks, tips };
}

export function meetsAutoPublishThreshold(score: number) {
  return score > AUTO_PUBLISH_MIN_SCORE;
}

export function getImpactTone(level: ImpactReport["level"]) {
  if (level === "alto") {
    return {
      text: "text-emerald-700",
      bg: "bg-emerald-50",
      border: "border-emerald-200",
      bar: "bg-emerald-600",
      label: "Impacto alto",
    };
  }

  if (level === "medio") {
    return {
      text: "text-amber-700",
      bg: "bg-amber-50",
      border: "border-amber-200",
      bar: "bg-amber-500",
      label: "Impacto medio",
    };
  }

  return {
    text: "text-brand",
    bg: "bg-brand/5",
    border: "border-brand/20",
    bar: "bg-brand",
    label: "Impacto bajo",
  };
}
