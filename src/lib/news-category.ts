import { isCategoryName, type Category } from "./categories";

type CategoryName = Category["name"];

/**
 * La sección no se deduce de la fuente ni del feed: se deduce del hecho.
 * Estas reglas cubren el caso más delicado para un diario argentino: una
 * noticia ocurrida en el exterior no puede quedar publicada como Política,
 * Economía o Sociedad argentina solo porque el hecho sea político, económico
 * o social.
 */

export type CategoryResolution = {
  category: string;
  corrected: boolean;
  reason?: string;
};

export function normalizeCategoryText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export const ARGENTINA_PATTERN =
  /argentina|argentino|argentinos|argentinas|buenos aires|casa rosada|milei|kirchner|peron|macri|indec|fmi|banco central|conurbano|patagonia|malvinas|seleccion argentina|albiceleste|boca|river|racing|independiente|san lorenzo|velez|estudiantes|huracan|lanus|rosario central|newell|talleres|belgrano|argentinos juniors|defensa y justicia|platense|banfield|tigre|central cordoba|sarmiento|barracas|riestra|gimnasia|lpf|liga profesional|conmebol|afa|congreso nacional|senado de la nacion|diputados de la nacion/i;

export const FOREIGN_COUNTRY_PATTERN =
  /estados unidos|ee\.?\s?uu|eeuu|washington|trump|biden|china|rusia|ucrania|israel|gaza|iran|irak|siria|libano|venezuela|brasil|chile|uruguay|paraguay|bolivia|peru|ecuador|colombia|mexico|guatemala|honduras|el salvador|nicaragua|costa rica|panama|cuba|republica dominicana|haiti|espana|madrid|barcelona|francia|paris|alemania|berlin|reino unido|londres|italia|roma|portugal|lisboa|grecia|turquia|egipto|sudafrica|nigeria|kenia|japon|tokio|corea|india|pakistan|australia|canada|union europea|otan/i;

export const GLOBAL_PATTERN =
  /guerra|mundial|global|crisis internacional|onu|otan|union europea|cambio climatico|pandemia|petroleo|energia|migracion|refugiados|dolar|inflacion|mercados|papa|vaticano|derechos humanos|conflicto/i;

export const ARCHIVE_PATTERN =
  /efemerides|aniversario|a \d+ anos|historia|historico|archivo|memoria|homenaje|nacio|murio|fallecio|un dia como hoy|siglo|decada/i;

export const SPORTS_PATTERN =
  /seleccion argentina|messi|futbol|partido|gol|liga profesional|libertadores|sudamericana|champions|premier|la liga|river|boca|racing|independiente|tenis|rugby|formula 1|automovilismo|basquet|nba|nfl|mlb|boxeo|voley|hockey/i;

export function isArgentinaFocused(value: string) {
  return ARGENTINA_PATTERN.test(normalizeCategoryText(value));
}

export function hasForeignFocus(value: string) {
  return FOREIGN_COUNTRY_PATTERN.test(normalizeCategoryText(value));
}

export function inferCategory(value: string) {
  const text = normalizeCategoryText(value);

  if (SPORTS_PATTERN.test(text)) {
    return "Deportes";
  }

  if (
    /salud|hospital|vacuna|enfermedad|medico|medicamento|epidemia|dengue|nutricion|obesidad|diabetes|cancer/.test(
      text,
    )
  ) {
    return "Salud";
  }

  if (
    /educacion|escuela|universidad|docente|estudiante|clase|matricula|colegio|secundaria|primaria|jardin de infantes/.test(
      text,
    )
  ) {
    return "Educación";
  }

  if (
    /tecnologia|inteligencia artificial|celular|internet|software|app|redes sociales|ciber|robot|algoritmo|startup|satelital/.test(
      text,
    )
  ) {
    return "Tecnología";
  }

  if (
    /ciencia|investigacion cientifica|estudio cientifico|descubrimiento|nasa|espacio|arqueologia|fisica|quimica|biologia|astronomia/.test(
      text,
    )
  ) {
    return "Ciencia";
  }

  if (
    /dolar|inflacion|indec|economia|presupuesto|salario|jubilacion|tarifa|impuesto|fmi|banco central|mercado|exportacion|importacion|pobreza|desempleo|inversion|bonos|riesgo pais/.test(
      text,
    )
  ) {
    return "Economía";
  }

  if (
    /gobierno|presidente|ministro|congreso|senado|diputad|ley|veto|decreto|eleccion|gobernador|intendente|politica|oficialismo|oposicion|casa rosada|ballotage/.test(
      text,
    )
  ) {
    return "Política";
  }

  if (
    /cultura|libro|cine|pelicula|musica|teatro|arte|museo|festival|concierto|literatura|escritor|actor|actriz/.test(
      text,
    )
  ) {
    return "Cultura";
  }

  if (
    hasForeignFocus(text) &&
    !ARGENTINA_PATTERN.test(text)
  ) {
    return "Internacional";
  }

  return "Sociedad";
}

/**
 * Corrige la categoría que devolvió la IA. La IA tiene la última palabra
 * sobre el contenido, pero estas dos reglas editoras son obligatorias:
 *
 * 1. Un hecho ocurrido o centrado en el exterior va a Internacional, salvo
 *    que tenga un ángulo argentino directo y evidente.
 * 2. Informes especiales se reserva para archivo, efemérides e historia; no
 *    para cualquier nota de actualidad.
 */
export function resolveCategory(input: {
  category: string;
  title: string;
  excerpt: string;
  body: string;
  alcance?: string | null;
}): CategoryResolution {
  const fullText = `${input.title} ${input.excerpt} ${input.body.slice(0, 2_500)}`;
  const lead = normalizeCategoryText(
    `${input.title} ${input.excerpt} ${input.body.slice(0, 1_200)}`,
  );
  const fallbackText = inferCategory(fullText);
  const fallback: CategoryName = isCategoryName(fallbackText)
    ? fallbackText
    : "Sociedad";
  const requested = isCategoryName(input.category)
    ? input.category
    : fallback;
  const argentina = ARGENTINA_PATTERN.test(lead);
  const foreign = FOREIGN_COUNTRY_PATTERN.test(lead);
  const archive = ARCHIVE_PATTERN.test(lead);

  // Deportes tiene su propia lógica: un partido de una liga extranjera sigue
  // siendo Deportes, no Internacional.
  if (requested === "Deportes") {
    return { category: requested, corrected: false };
  }

  if (requested === "Informes especiales" && !archive) {
    return {
      category: fallback,
      corrected: true,
      reason:
        "Informes especiales quedó reservada para archivo, efemérides e historia.",
    };
  }

  if (
    requested !== "Internacional" &&
    (input.alcance === "internacional" || (foreign && !argentina))
  ) {
    return {
      category: "Internacional",
      corrected: true,
      reason:
        "El hecho ocurre fuera de la Argentina y no tiene un ángulo argentino directo.",
    };
  }

  // Si la IA eligió Internacional pero el texto está centrado en Argentina,
  // devolvemos la sección temática real para no esconder una noticia local.
  if (
    requested === "Internacional" &&
    argentina &&
    !foreign &&
    fallback !== requested
  ) {
    return {
      category: fallback,
      corrected: true,
      reason:
        "La nota está centrada en la Argentina y corresponde a su sección temática.",
    };
  }

  return { category: requested, corrected: false };
}
