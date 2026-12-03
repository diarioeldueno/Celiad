import { isAdminAuthenticated } from "@/lib/admin-auth";
import { CATEGORY_NAMES } from "@/lib/categories";

const MAX_INPUT_LENGTH = 12_000;
const MAX_PAGE_TEXT_LENGTH = 7_000;
const MAX_FETCH_BYTES = 1_500_000;
const FETCH_TIMEOUT_MS = 12_000;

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

function normalizeDraft(value: unknown): AiDraft {
  if (!value || typeof value !== "object") {
    throw new Error("La IA no devolvió un JSON válido.");
  }

  const draft = value as Record<string, unknown>;
  const titulo =
    typeof draft.titulo === "string" ? cleanTitle(draft.titulo) : "";
  const bajada = typeof draft.bajada === "string" ? draft.bajada.trim() : "";
  const cuerpo = typeof draft.cuerpo === "string" ? draft.cuerpo.trim() : "";
  const rawCategory =
    typeof draft.categoria === "string" ? draft.categoria.trim() : "";

  const categoria =
    CATEGORY_NAMES.find(
      (name) => name.toLowerCase() === rawCategory.toLowerCase(),
    ) ?? "Sociedad";

  if (!titulo || !cuerpo) {
    throw new Error("La IA devolvió un borrador incompleto.");
  }

  return {
    titulo: titulo.slice(0, 180),
    bajada: bajada.slice(0, 500),
    categoria,
    cuerpo: cuerpo.slice(0, 24_000),
  };
}

function buildPrompt(source: string) {
  return `Sos redactor de Celiad, un diario argentino de política, economía y actualidad.

Fuente o apuntes:
"""
${source}
"""

Redactá una noticia en español rioplatense, con estilo periodístico claro, preciso y atractivo. Reglas:
- El título debe tener entre 45 y 100 caracteres, con un dato concreto y sin mayúsculas sostenidas.
- La bajada debe resumir qué pasó y por qué importa en 1 o 2 oraciones.
- El cuerpo debe tener entre 6 y 9 párrafos separados por una línea en blanco.
- No inventes datos que no aparezcan en la fuente. Si falta un dato, escribí con cautela.
- No incluyas títulos internos, listas, tablas ni bloques de código.
- Podés usar **texto** para resaltar en rojo hasta 4 frases clave y __texto__ para datos institucionales importantes.
- Elegí una sola categoría de esta lista: ${CATEGORY_NAMES.join(", ")}.

Devolvé únicamente un objeto JSON con las claves titulo, bajada, categoria y cuerpo.`;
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
) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model,
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    method: "POST",
    signal: AbortSignal.timeout(60_000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: buildPrompt(source) }],
        },
      ],
      generationConfig: {
        temperature: 0.45,
        maxOutputTokens: 4096,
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
  let lastError: unknown = null;

  for (const model of models) {
    try {
      return await requestGemini(model, source, apiKey);
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      const retryable =
        /high demand|unavailable|503|429|aborted|timeout/i.test(message);

      if (!retryable) throw error;

      console.warn(
        `[redactar] ${model} no está disponible; se prueba el siguiente modelo.`,
      );
    }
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
