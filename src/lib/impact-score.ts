import { getArticlePlainText, parseNewsBody } from "./news-content";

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
};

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
  "crisis",
  "renuncia",
];

function countWords(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).length;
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
  const passed = condition(value);
  const status: ImpactStatus = passed
    ? "good"
    : value === 0
      ? "bad"
      : "warn";

  return {
    id,
    label,
    detail: passed ? good : bad,
    status,
    points: passed ? max : 0,
    max,
  };
}

/**
 * Analiza una nota con reglas editoriales simples y deterministas. No usa IA:
 * sirve como semáforo inmediato mientras se escribe y funciona sin conexión.
 */
export function analyzeImpact(input: ImpactInput): ImpactReport {
  const title = input.title.trim();
  const excerpt = input.excerpt.trim();
  const titleLength = title.length;
  const titleWords = countWords(title);
  const excerptLength = excerpt.length;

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
  const hasImage = blocks.some((block) => block.type === "image");
  const hasTable = blocks.some(
    (block) => block.type === "table" || block.type === "list",
  );
  const lowered = `${title} ${excerpt}`.toLowerCase();
  const strongHits = STRONG_WORDS.filter((word) => lowered.includes(word));
  const hasNumber = /\d/.test(title);
  const hasQuoteMarks = /["“”«»]|:/.test(title);
  const isAllCaps = title.length > 12 && title === title.toUpperCase();

  const checks: ImpactCheck[] = [
    check(
      "title-length",
      "Título con extensión periodística",
      (value) => value >= 38 && value <= 105,
      titleLength,
      14,
      "Tiene un largo adecuado para portada y redes.",
      titleLength === 0
        ? "Todavía no hay título."
        : "Buscá entre 38 y 105 caracteres: más corto pierde contexto, más largo se corta.",
    ),
    check(
      "title-hook",
      "Gancho informativo",
      (value) => value >= 6,
      titleWords,
      8,
      "El título tiene suficientes palabras para explicar qué pasó.",
      "El título es demasiado breve o todavía está vacío.",
    ),
    check(
      "title-data",
      "Dato concreto en el título",
      () => hasNumber,
      hasNumber ? 1 : 0,
      8,
      "Incluye una cifra, fecha o dato verificable.",
      "Sumá un dato concreto (monto, cantidad, fecha) para que sea más atractivo.",
    ),
    check(
      "title-strong",
      "Palabras de interés público",
      () => strongHits.length > 0,
      strongHits.length,
      10,
      `Usa términos que atraen la atención (${strongHits.slice(0, 3).join(", ")}).`,
      "Probá incluir el hecho central con palabras concretas: crisis, récord, renuncia, aumento…",
    ),
    check(
      "title-quote",
      "Voz o declaración",
      () => hasQuoteMarks,
      hasQuoteMarks ? 1 : 0,
      5,
      "El título anticipa una declaración o un hecho concreto.",
      "Una cita o dos puntos pueden darle más fuerza al título.",
    ),
    check(
      "excerpt",
      "Bajada que completa la información",
      (value) => value >= 80 && value <= 260,
      excerptLength,
      12,
      "La bajada explica el contexto sin repetir el título.",
      "Escribí una bajada de 80 a 260 caracteres con el qué, el quién y el porqué.",
    ),
    check(
      "body-size",
      "Cuerpo con desarrollo suficiente",
      (value) => value >= 250,
      bodyWords,
      20,
      "La nota tiene material para sostener la lectura.",
      bodyWords === 0
        ? "Todavía no hay cuerpo."
        : "Menos de 250 palabras suele quedarse corto para una noticia completa.",
    ),
    check(
      "paragraphs",
      "Párrafos legibles",
      (value) => value >= 4,
      paragraphCount,
      10,
      "El texto está dividido en párrafos claros.",
      "Dividí el cuerpo en al menos cuatro párrafos para facilitar la lectura.",
    ),
    check(
      "heads",
      "Subtítulos o recursos visuales",
      (value) => value >= 1,
      headingCount + (hasImage ? 1 : 0) + (hasTable ? 1 : 0),
      8,
      "La nota respira con subtítulos, imágenes o recursos.",
      "Agregá un subtítulo, una imagen intermedia o una tabla para cortar el bloque de texto.",
    ),
    check(
      "quote",
      "Voces en el cuerpo",
      () => hasQuote,
      hasQuote ? 1 : 0,
      5,
      "Incluye una cita destacada.",
      "Sumá una cita textual: le da credibilidad y ritmo a la nota.",
    ),
    check(
      "image",
      "Imagen principal",
      (value) => value > 0,
      input.image.trim() ? 1 : 0,
      5,
      "La noticia tiene imagen de portada.",
      "Elegí una imagen principal: sin foto, la nota pierde presencia en portada.",
    ),
    check(
      "caps",
      "Título sin gritos",
      () => !isAllCaps,
      isAllCaps ? 0 : 1,
      5,
      "El título está bien escrito, sin todo en mayúsculas.",
      "Evitá escribir todo el título en mayúsculas: cansa la lectura y parece spam.",
    ),
  ];

  if (input.breaking) {
    checks.push({
      id: "breaking",
      label: "Marcada como último momento",
      detail:
        "Se mostrará con alerta durante 24 horas desde la publicación.",
      status: "good",
      points: 5,
      max: 5,
    });
  }

  const earned = checks.reduce((total, item) => total + item.points, 0);
  const possible = checks.reduce((total, item) => total + item.max, 0);
  const score = Math.round((earned / possible) * 100);

  const level: ImpactReport["level"] =
    score >= 75 ? "alto" : score >= 50 ? "medio" : "bajo";

  const headline =
    level === "alto"
      ? "Nota llamativa: está lista para pelear un lugar en portada."
      : level === "medio"
        ? "Nota correcta: con algunos ajustes puede destacarse más."
        : "Todavía no despega: necesita más información o recursos.";

  const tips = checks
    .filter((item) => item.status !== "good")
    .slice(0, 3)
    .map((item) => item.detail);

  return { score, level, headline, checks, tips };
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
