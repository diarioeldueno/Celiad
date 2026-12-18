/**
 * Puntaje editorial de importancia (1 a 10) que acompaña a cada noticia.
 *
 * Lo asigna la IA al redactar y se guarda dentro del documento JSON del cuerpo
 * para no depender de una columna nueva. Si falta o viene mal formado se usa 5,
 * un valor neutro que no excluye la nota de los feeds automáticos.
 */

export const IMPORTANCE_SCORE_MIN = 1;
export const IMPORTANCE_SCORE_MAX = 10;
export const DEFAULT_IMPORTANCE_SCORE = 5;

export function clampImportanceScore(value: number) {
  if (!Number.isFinite(value)) return DEFAULT_IMPORTANCE_SCORE;

  return Math.min(
    IMPORTANCE_SCORE_MAX,
    Math.max(IMPORTANCE_SCORE_MIN, Math.round(value)),
  );
}

export function parseImportanceScore(value: unknown) {
  if (typeof value === "number") return clampImportanceScore(value);

  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return clampImportanceScore(parsed);
  }

  return DEFAULT_IMPORTANCE_SCORE;
}
