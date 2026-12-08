import { promises as fs } from "node:fs";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "data");
const TMP_DIR = "/tmp";

function isVercelRuntime() {
  return Boolean(process.env.VERCEL);
}

/**
 * En Vercel el sistema de archivos del proyecto es de solo lectura: los
 * archivos de `data/` se leen desde el bundle, pero cualquier escritura tiene
 * que ir a `/tmp`. En local se sigue usando `data/` como siempre.
 */
export function dataFilePath(fileName: string) {
  return isVercelRuntime()
    ? path.join(TMP_DIR, fileName)
    : path.join(DATA_DIR, fileName);
}

/**
 * Lee un archivo de datos. En Vercel intenta primero `/tmp` y cae al
 * `data/` incluido en el despliegue. Devuelve `null` si no existe en ninguno
 * de los dos lugares.
 */
export async function readDataFile(fileName: string): Promise<string | null> {
  const candidates = isVercelRuntime()
    ? [path.join(TMP_DIR, fileName), path.join(DATA_DIR, fileName)]
    : [path.join(DATA_DIR, fileName)];

  let lastError: unknown = null;

  for (const candidate of candidates) {
    try {
      return await fs.readFile(candidate, "utf8");
    } catch (error) {
      lastError = error;
    }
  }

  if (
    lastError &&
    (lastError as NodeJS.ErrnoException).code !== "ENOENT"
  ) {
    throw lastError;
  }

  return null;
}

/**
 * Escribe un archivo de datos en la ruta correspondiente. Nunca lanza: un
 * fallo de persistencia se registra y la operación principal continúa.
 */
export async function writeDataFile(
  fileName: string,
  contents: string,
): Promise<boolean> {
  const target = dataFilePath(fileName);

  try {
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, contents, "utf8");
    return true;
  } catch (error) {
    console.warn(
      `[data] No se pudo escribir ${target}.`,
      error instanceof Error ? error.message : error,
    );
    return false;
  }
}
