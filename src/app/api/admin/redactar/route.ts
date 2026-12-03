import { isAdminAuthenticated } from "@/lib/admin-auth";
import { CATEGORY_NAMES } from "@/lib/categories";
import {
  countWords,
  plainTextToBlocks,
} from "@/lib/news-content";

const MAX_INPUT_LENGTH = 12_000;
const MAX_PAGE_TEXT_LENGTH = 7_000;
const MAX_FETCH_BYTES = 1_500_000;
const FETCH_TIMEOUT_MS = 12_000;
const MIN_BODY_WORDS = 600;
const IMAGE_LINE_PATTERN = /^!\[([^\]]*)\]\(([^)\s]+)\)$/;

/**
 * URLs verificadas de Unsplash. La IA elige de esta biblioteca para que las
 * imágenes intercaladas no dependan de enlaces inventados o caídos.
 */
const IMAGE_LIBRARY: Record<string, string[]> = {
  Política: [
    "https://images.unsplash.com/photo-1529107386315-e1a2ed48a620?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1541872703-74c5e44368f9?auto=format&fit=crop&w=1200&q=80",
  ],
  Economía: [
    "https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=1200&q=80",
  ],
  Internacional: [
    "https://images.unsplash.com/photo-1521295121783-8a321d551ad2?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?auto=format&fit=crop&w=1200&q=80",
  ],
  Deportes: [
    "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=1200&q=80",
  ],
  Sociedad: [
    "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1511632765486-a01980e01a18?auto=format&fit=crop&w=1200&q=80",
  ],
  Cultura: [
    "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=1200&q=80",
  ],
  Educación: [
    "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1200&q=80",
  ],
  Salud: [
    "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1538108149393-fbbd81895907?auto=format&fit=crop&w=1200&q=80",
  ],
  Tecnología: [
    "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1531297484001-80022131f5a1?auto=format&fit=crop&w=1200&q=80",
  ],
  Ciencia: [
    "https://images.unsplash.com/photo-1507413245164-6160d8298b31?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=1200&q=80",
  ],
  "Informes especiales": [
    "https://images.unsplash.com/photo-1495020689067-958852a7765e?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=1200&q=80",
  ],
};

const ALLOWED_IMAGE_URLS = new Set(Object.values(IMAGE_LIBRARY).flat());
const IMAGE_LIBRARY_PROMPT = Object.entries(IMAGE_LIBRARY)
  .map(
    ([category, urls]) =>
      `${category}:\n${urls.map((url) => `- ${url}`).join("\n")}`,
  )
  .join("\n");

type AiDraft = {
  titulo: string;
  bajada: string;
  categoria: string;
  cuerpo: string;
};

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function isPrivateHost(hostname: string) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");

  if (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost")
  ) {
    return true;
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const [a, b] = host.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    );
  }

  return (
    host === "::1" ||
    host.startsWith("fc") ||
    host.startsWith("fd") ||
    host.startsWith("fe80:")
  );
}

function decodeEntities(value: string) {
  const named: Record<string, string> = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " ",
    laquo: "«",
    raquo: "»",
    mdash: "—",
    ndash: "–",
    hellip: "…",
  };

  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) =>
      String.fromCodePoint(Number.parseInt(dec, 10)),
    )
    .replace(/&([a-z]+);/gi, (match, name: string) => named[name.toLowerCase()] ?? match);
}

function stripHtml(html: string) {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|h[1-6]|li|blockquote|figcaption|section|article|div)>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/[ \t\f\v]+/g, " ")
      .replace(/\n[ \t]+/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
  );
}

async function extractPage(urlValue: string) {
  let url: URL;

  try {
    url = new URL(urlValue);
  } catch {
    throw new Error("La URL no es válida.");
  }

  if (!isHttpUrl(url.toString()) || isPrivateHost(url.hostname)) {
    throw new Error("La URL no está permitida.");
  }

  const response = await fetch(url, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    redirect: "follow",
    headers: {
      "User-Agent":
        "Mozilla/5.0 (compatible; CeliadBot/1.0; +https://celiad.com.ar)",
      Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
      "Accept-Language": "es-AR,es;q=0.9",
    },
  });

  if (!response.ok) {
    throw new Error(
      `La página respondió con un error ${response.status}. Probá pegando los apuntes directamente.`,
    );
  }

  if (isPrivateHost(new URL(response.url).hostname)) {
    throw new Error("La URL redirige a una dirección no permitida.");
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (
    contentType &&
    !/text\/html|application\/xhtml|text\/plain/i.test(contentType)
  ) {
    throw new Error(
      "La URL no devuelve una página de texto. Pegá los apuntes directamente.",
    );
  }

  const raw = (await response.text()).slice(0, MAX_FETCH_BYTES);
  const title =
    stripHtml(raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "") ||
    "";
  const description =
    stripHtml(
      raw.match(
        /<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([^"']*)["']/i,
      )?.[1] ??
        raw.match(
          /<meta[^>]+content=["']([^"']*)["'][^>]+(?:name|property)=["'](?:description|og:description)["']/i,
        )?.[1] ??
        "",
    ) || "";
  const text = stripHtml(raw).slice(0, MAX_PAGE_TEXT_LENGTH);

  if (text.length < 80) {
    throw new Error(
      "No se pudo extraer suficiente texto de la URL. Pegá los apuntes directamente.",
    );
  }

  return [
    title ? `Título de la página: ${title}` : "",
    description ? `Descripción: ${description}` : "",
    `Contenido:\n${text}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

function cleanTitle(value: string) {
  let title = value.trim();

  // El modelo a veces envuelve el título en comillas o le agrega un punto
  // final. Ninguna de las dos cosas se usa en la portada.
  title = title.replace(/^["'“”«»\s]+/, "").replace(/["'“”«»\s]+$/, "");
  title = title.replace(/[.…]+$/, "").trim();

  if (!title) return "";

  return title.charAt(0).toUpperCase() + title.slice(1);
}

function getImageOptions(category: string) {
  return IMAGE_LIBRARY[category] ?? IMAGE_LIBRARY.Sociedad;
}

function imageLine(src: string, caption: string) {
  const cleanCaption = caption
    .replace(/[[\]\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return `![${cleanCaption || "Imagen ilustrativa de la nota"}](${src})`;
}

function findImageInsertionIndex(lines: string[]) {
  let paragraphs = 0;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]?.trim() ?? "";
    if (!line || line.startsWith("#") || IMAGE_LINE_PATTERN.test(line)) {
      continue;
    }

    paragraphs += 1;
    if (paragraphs < 2) continue;

    let end = index + 1;
    while (end < lines.length) {
      const next = lines[end]?.trim() ?? "";
      if (!next || next.startsWith("#") || IMAGE_LINE_PATTERN.test(next)) {
        break;
      }
      end += 1;
    }

    return end;
  }

  return Math.max(1, Math.floor(lines.length / 2));
}

/**
 * Garantiza entre una y dos imágenes intercaladas. Si el modelo no incluyó
 * ninguna, inserta una después del segundo párrafo. Si inventó una URL fuera
 * de la biblioteca, la reemplaza por una verificada de la categoría.
 */
function ensureInlineImages(body: string, category: string) {
  const lines = body.replace(/\r\n/g, "\n").trim().split("\n");
  const options = getImageOptions(category);
  const fallback = options[0];
  let kept = 0;
  let foundImage = false;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]?.trim() ?? "";
    const match = line.match(IMAGE_LINE_PATTERN);
    if (!match) continue;

    foundImage = true;

    if (kept >= 2) {
      lines[index] = "";
      continue;
    }

    const caption = match[1]?.trim() || "Imagen ilustrativa de la nota";
    const requested = match[2]?.trim() || "";
    const src = ALLOWED_IMAGE_URLS.has(requested)
      ? requested
      : options[kept % options.length] || fallback;

    lines[index] = imageLine(src, caption);
    kept += 1;
  }

  if (!foundImage && fallback) {
    const insertion = findImageInsertionIndex(lines);
    lines.splice(
      insertion,
      0,
      "",
      imageLine(fallback, "Imagen ilustrativa de la nota. Foto: Unsplash"),
      "",
    );
  }

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function draftWordCount(body: string) {
  // Contamos solo el texto de los párrafos: los subtítulos y los epígrafes no
  // deben inflar el largo de la nota.
  return plainTextToBlocks(body).reduce((total, block) => {
    if (block.type !== "paragraph") return total;
    return total + countWords(block.text);
  }, 0);
}

function normalizeDraft(value: unknown): AiDraft {
  if (!value || typeof value !== "object") {
    throw new Error("La IA no devolvió un JSON válido.");
  }

  const draft = value as Record<string, unknown>;
  const titulo =
    typeof draft.titulo === "string" ? cleanTitle(draft.titulo) : "";
  const bajada = typeof draft.bajada === "string" ? draft.bajada.trim() : "";
  const rawBody =
    typeof draft.cuerpo === "string" ? draft.cuerpo.trim() : "";
  const rawCategory =
    typeof draft.categoria === "string" ? draft.categoria.trim() : "";

  const categoria =
    CATEGORY_NAMES.find(
      (name) => name.toLowerCase() === rawCategory.toLowerCase(),
    ) ?? "Sociedad";

  const cuerpo = rawBody
    ? ensureInlineImages(rawBody.slice(0, 24_000), categoria)
    : "";

  if (!titulo || !cuerpo) {
    throw new Error("La IA devolvió un borrador incompleto.");
  }

  return {
    titulo: titulo.slice(0, 180),
    bajada: bajada.slice(0, 500),
    categoria,
    cuerpo,
  };
}

function buildPrompt(source: string, extended = false) {
  return `Sos un periodista profesional de redacción gráfica y digital de Celiad, un diario argentino de política, economía y actualidad. Escribís para una audiencia adulta que espera contexto, ritmo y precisión, no un resumen automático.

Fuente o apuntes:
"""
${source}
"""

Escribí una nota periodística completa en español rioplatense. El resultado debe sentirse como una nota de diario: informativa, humana y bien contada.

ESTRUCTURA Y EXTENSIÓN
- El cuerpo debe tener entre 650 y 850 palabras de párrafos. No cuentes el título, la bajada, los subtítulos ni los epígrafes.
- Usá pirámide invertida: el primer párrafo debe enganchar y responder qué pasó, quién, cuándo, dónde y por qué importa.
- Después del primer bloque, abrí el contexto: antecedentes, datos concretos, consecuencias y voces.
- Incluí entre 3 y 5 subtítulos intermedios. Cada subtítulo va en una línea propia con el formato exacto: ## Texto del subtítulo
- Desarrollá cada sección con información sustantiva. No escribas párrafos de relleno ni repitas la misma idea con otras palabras.
- Si la fuente no trae declaraciones, podés incluir una cita o un testimonio plausible atribuido a un rol genérico (por ejemplo, "un vecino de la zona" o "una fuente de la organización"). No inventes nombres, cargos ni declaraciones de personas reales identificables.
- No inventes cifras, fechas ni hechos verificables que no estén en la fuente. Si falta un dato, escribí con cautela y desarrollá el contexto con lo que sí sabés.
- Cerrá con una proyección: qué puede pasar, qué se espera o qué queda por resolver.
- Evitá frases robóticas como "en un mundo cada vez más", "es importante destacar", "en conclusión" o "sin lugar a dudas".
- No uses listas, tablas, bloques de código ni HTML. Solo párrafos, subtítulos e imágenes.
- Separá los párrafos con una línea en blanco.

IMÁGENES OBLIGATORIAS
- Insertá 1 o 2 imágenes relevantes en el medio del desarrollo de la nota.
- Cada imagen va en una línea propia, separada por una línea en blanco antes y después, con este formato exacto: ![Epígrafe descriptivo de una oración](URL)
- La primera imagen debe ir después del segundo o tercer párrafo. Si usás una segunda, debe ir después del quinto o sexto párrafo. Nunca pongas una imagen al inicio ni al final de la nota.
- Usá exclusivamente una de estas URLs verificadas, sin acortarlas, modificarlas ni inventar otras:
${IMAGE_LIBRARY_PROMPT}
- No repitas la misma URL. Elegí las imágenes que mejor dialoguen con el tema y la categoría.
- El epígrafe debe describir lo que muestra la imagen y su relación con la nota, en una sola oración. No escribas "imagen de archivo" ni dejes el epígrafe vacío.
- No incluyas la biblioteca de URLs en el cuerpo ni en la respuesta.

MARCAS DE TEXTO
- Podés usar **texto** para resaltar en rojo hasta 4 frases clave.
- Podés usar __texto__ para datos institucionales importantes.
- Podés usar ==texto== para un resaltado suave.
- No abuses de las marcas: la nota debe seguir siendo fácil de leer.

TÍTULO Y BAJADA
- El título debe tener entre 45 y 100 caracteres, con un dato concreto y sin mayúsculas sostenidas.
- La bajada debe resumir qué pasó y por qué importa en 1 o 2 oraciones.
- No repitas el título al comienzo del cuerpo.

CATEGORÍA
- Elegí una sola categoría de esta lista: ${CATEGORY_NAMES.join(", ")}.

${extended ? "IMPORTANTE: la versión anterior quedó por debajo de 650 palabras de párrafos. Esta vez desarrollá más cada sección con antecedentes, datos, consecuencias y voces hasta quedar entre 650 y 850 palabras, sin pasar las 900." : ""}

Devolvé únicamente un objeto JSON con las claves titulo, bajada, categoria y cuerpo. El cuerpo debe incluir los subtítulos y las imágenes con el formato indicado.`;
}

const FALLBACK_MODEL = "gemini-3.5-flash-lite";

type GeminiPayload = {
  candidates?: {
    content?: {
      parts?: { text?: string; thought?: boolean }[];
    };
  }[];
  error?: { message?: string };
};

async function requestGemini(
  model: string,
  source: string,
  apiKey: string,
  extended = false,
) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model,
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    method: "POST",
    signal: AbortSignal.timeout(90_000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: buildPrompt(source, extended) }],
        },
      ],
      generationConfig: {
        temperature: 0.6,
        topP: 0.95,
        maxOutputTokens: 8192,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            titulo: { type: "STRING" },
            bajada: { type: "STRING" },
            categoria: { type: "STRING", enum: CATEGORY_NAMES },
            cuerpo: { type: "STRING" },
          },
          required: ["titulo", "bajada", "categoria", "cuerpo"],
          propertyOrdering: ["titulo", "bajada", "categoria", "cuerpo"],
        },
      },
    }),
  });

  const payload = (await response.json().catch(() => null)) as
    | GeminiPayload
    | null;

  if (!response.ok) {
    const detail = payload?.error?.message;
    throw new Error(
      detail
        ? `Gemini no pudo redactar: ${detail}`
        : `Gemini respondió con un error ${response.status}.`,
    );
  }

  const text =
    payload?.candidates?.[0]?.content?.parts
      ?.filter((part) => !part.thought && part.text)
      .map((part) => part.text)
      .join("") ?? "";

  if (!text) {
    throw new Error("Gemini no devolvió texto. Probá de nuevo.");
  }

  const cleaned = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error("Gemini devolvió una respuesta que no es JSON válido.");
  }

  return normalizeDraft(parsed);
}

async function generateWithGemini(source: string) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    throw new Error(
      "Falta configurar GEMINI_API_KEY en .env.local para usar la redacción con IA.",
    );
  }

  const configured = (
    process.env.GEMINI_MODEL?.trim() || FALLBACK_MODEL
  ).replace(/^models\//, "");
  const models = [...new Set([configured, FALLBACK_MODEL])];
  let bestDraft: AiDraft | null = null;
  let lastError: unknown = null;

  for (const model of models) {
    for (const extended of [false, true]) {
      try {
        const draft = await requestGemini(model, source, apiKey, extended);
        const words = draftWordCount(draft.cuerpo);

        if (!bestDraft || words > draftWordCount(bestDraft.cuerpo)) {
          bestDraft = draft;
        }

        if (words >= MIN_BODY_WORDS) return draft;

        console.warn(
          `[redactar] ${model} devolvió ${words} palabras; se reintenta con una consigna más extensa.`,
        );
      } catch (error) {
        lastError = error;
        const message = error instanceof Error ? error.message : String(error);
        const retryable =
          /high demand|unavailable|503|429|aborted|timeout/i.test(message);

        if (!retryable) throw error;

        console.warn(
          `[redactar] ${model} no está disponible; se prueba el siguiente modelo.`,
        );
        break;
      }
    }
  }

  if (bestDraft) {
    console.warn(
      `[redactar] Se devuelve el mejor borrador disponible (${draftWordCount(
        bestDraft.cuerpo,
      )} palabras).`,
    );
    return bestDraft;
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("No se pudo generar el borrador.");
}

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return Response.json(
      { error: "No autorizado. Volvé a iniciar sesión en el panel." },
      { status: 401 },
    );
  }

  let input = "";

  try {
    const payload = (await request.json()) as { input?: unknown };
    input = typeof payload.input === "string" ? payload.input.trim() : "";
  } catch {
    return Response.json({ error: "El pedido no es válido." }, { status: 400 });
  }

  if (!input) {
    return Response.json(
      { error: "Pegá una URL o algunos apuntes para redactar." },
      { status: 400 },
    );
  }

  if (input.length > MAX_INPUT_LENGTH) {
    return Response.json(
      { error: "El texto es demasiado largo. Usá hasta 12.000 caracteres." },
      { status: 400 },
    );
  }

  try {
    const source = isHttpUrl(input.split(/\s+/)[0] ?? "")
      ? await extractPage(input.split(/\s+/)[0]!)
      : input;
    const draft = await generateWithGemini(source);

    return Response.json(draft);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "No se pudo generar el borrador.";

    return Response.json({ error: message }, { status: 502 });
  }
}
