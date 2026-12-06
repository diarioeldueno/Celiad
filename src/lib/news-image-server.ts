import { promises as fs } from "node:fs";
import path from "node:path";
import { isRealNewsImage } from "./news-image";

const IMAGE_TIMEOUT_MS = 12_000;
const MIN_LOCAL_BYTES = 8_000;
const MIN_REMOTE_BYTES = 8_000;
const CACHE_TTL_MS = 10 * 60 * 1000;
const BROWSER_HEADERS = {
  Accept: "image/avif,image/webp,image/png,image/jpeg,image/*,*/*;q=0.8",
  "Accept-Language": "es-AR,es;q=0.9,en;q=0.8",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

export type ImageValidation = {
  ok: boolean;
  reason?: string;
  contentType?: string;
  bytes?: number;
};

const memoryCache = new Map<
  string,
  { expiresAt: number; result: ImageValidation }
>();

function readImageMagic(bytes: Uint8Array) {
  if (bytes.length < 4) return "";
  const hex = [...bytes.slice(0, 12)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");

  if (hex.startsWith("ffd8ff")) return "jpeg";
  if (hex.startsWith("89504e47")) return "png";
  if (hex.startsWith("47494638")) return "gif";
  if (hex.startsWith("424d")) return "bmp";
  if (hex.startsWith("52494646") && hex.slice(16, 24) === "57454250") {
    return "webp";
  }
  if (hex.slice(8, 16) === "66747970") {
    if (hex.includes("61766966")) return "avif";
    if (hex.includes("68656963") || hex.includes("6d696631")) return "heic";
  }

  return "";
}

function cacheKey(src: string, referer: string) {
  return `${src}\n${referer}`;
}

async function validateLocalImage(src: string): Promise<ImageValidation> {
  const publicDir = path.resolve(process.cwd(), "public");
  const cleanPath = decodeURIComponent(src.split(/[?#]/)[0]);
  const filePath = path.resolve(publicDir, `.${cleanPath}`);
  const relative = path.relative(publicDir, filePath);

  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    return { ok: false, reason: "La ruta de la imagen no está permitida." };
  }

  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) {
      return { ok: false, reason: "La imagen no existe en /public." };
    }
    if (stat.size < MIN_LOCAL_BYTES) {
      return {
        ok: false,
        reason: "La imagen es demasiado chica para usarse como principal.",
      };
    }

    const handle = await fs.open(filePath, "r");
    try {
      const buffer = Buffer.alloc(12);
      await handle.read(buffer, 0, buffer.length, 0);
      const magic = readImageMagic(buffer);
      if (!magic) {
        return {
          ok: false,
          reason: "El archivo no parece una imagen válida.",
        };
      }
    } finally {
      await handle.close();
    }

    return { ok: true, bytes: stat.size };
  } catch {
    return { ok: false, reason: "No se pudo leer la imagen local." };
  }
}

async function fetchRemoteImage(
  src: string,
  referer: string,
): Promise<ImageValidation> {
  const response = await fetch(src, {
    method: "GET",
    cache: "no-store",
    redirect: "follow",
    signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
    headers: {
      ...BROWSER_HEADERS,
      ...(referer ? { Referer: referer } : {}),
    },
  }).catch(() => null);

  if (!response) {
    return { ok: false, reason: "La imagen no respondió." };
  }

  if (!response.ok) {
    return {
      ok: false,
      reason: `La imagen respondió ${response.status}.`,
    };
  }

  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  if (/svg|html|json|text\//i.test(contentType)) {
    return {
      ok: false,
      reason: "La fuente devolvió un archivo que no es una foto.",
    };
  }

  const declaredBytes = Number(response.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredBytes) && declaredBytes > 0) {
    if (declaredBytes < MIN_REMOTE_BYTES) {
      return {
        ok: false,
        reason: "La imagen es demasiado chica para usarse como principal.",
      };
    }
  }

  let magic = "";
  let readBytes = 0;

  try {
    const reader = response.body?.getReader();
    if (reader) {
      const chunk = await reader.read();
      if (chunk.value) {
        magic = readImageMagic(chunk.value);
        readBytes = chunk.value.byteLength;
      }
      await reader.cancel().catch(() => undefined);
    }
  } catch {
    // Si no se puede leer el cuerpo, nos alcanza con el tipo de contenido.
  }

  if (!magic && !/^image\//i.test(contentType)) {
    return {
      ok: false,
      reason: "La URL no devolvió una imagen válida.",
    };
  }

  if (magic === "gif") {
    return {
      ok: false,
      reason: "No usamos GIF como imagen principal de una noticia.",
    };
  }

  if (!magic && declaredBytes === 0 && readBytes === 0) {
    return {
      ok: false,
      reason: "No se pudo comprobar que la URL sea una imagen real.",
    };
  }

  return {
    ok: true,
    contentType: contentType || magic,
    bytes: declaredBytes || readBytes,
  };
}

/**
 * Comprueba que la imagen exista, pese lo suficiente y sea una imagen real.
 * Para URLs remotas usa el referer de la nota: muchos CDN de medios rechazan
 * pedidos sin referer y no queremos descartar fotos válidas por eso.
 */
export async function validateNewsImage(
  value: string,
  options: { referer?: string } = {},
): Promise<ImageValidation> {
  const src = value.trim();
  if (!isRealNewsImage(src)) {
    return {
      ok: false,
      reason:
        "La imagen es genérica, es un logo/placeholder o la URL no es válida.",
    };
  }

  const referer = options.referer?.trim() ?? "";
  const key = cacheKey(src, referer);
  const cached = memoryCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.result;

  let result: ImageValidation;

  if (src.startsWith("/")) {
    result = await validateLocalImage(src);
  } else {
    result = await fetchRemoteImage(src, referer);
    if (!result.ok) {
      const retry = await fetchRemoteImage(src, "");
      if (retry.ok) result = retry;
    }
  }

  memoryCache.set(key, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    result,
  });

  return result;
}
