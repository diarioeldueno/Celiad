const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const CLOUDFLARE_ENDPOINT = (accountId: string) =>
  `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
    accountId,
  )}/ai/v1/chat/completions`;
const GEMINI_ENDPOINT = (model: string, apiKey: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model,
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

const DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";
const DEFAULT_CLOUDFLARE_MODEL =
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const DEFAULT_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
];
const DEFAULT_TIMEOUT_MS = 55_000;
/** Cloudflare redacta notas largas: le garantizamos al menos 45 segundos. */
const CLOUDFLARE_MIN_TIMEOUT_MS = 45_000;

/**
 * Consigna de sistema común a Groq y Cloudflare. No reemplaza las reglas
 * editoriales del prompt de usuario: las refuerza y exige JSON limpio.
 */
const SYSTEM_PROMPT =
  "Sos un periodista y editor profesional argentino. Seguí al pie de la letra todas las reglas editoriales, de tono, extensión, estructura y formato indicadas en el prompt del usuario. El cuerpo de la noticia debe tener obligatoriamente al menos 500 palabras bien desarrolladas, con contexto, citas y subtítulos claros. Respondé ÚNICAMENTE con un objeto JSON válido que respete exactamente las claves y valores permitidos pedidos, sin markdown ni texto extra.";

export type AiProvider = "groq" | "cloudflare" | "gemini";

export type GenerateJsonWithCascadeOptions = {
  /** Prompt editorial completo. No se modifica dentro de la cascada. */
  prompt: string;
  temperature?: number;
  maxOutputTokens?: number;
  /** Esquema de respuesta de Gemini, cuando el llamador lo tenga. */
  responseSchema?: unknown;
  /** Tiempo máximo por intento de proveedor. */
  timeoutMs?: number;
  /** Tiempo máximo para toda la cascada, incluidos los reintentos de Gemini. */
  totalTimeoutMs?: number;
  /** Cadena de modelos Gemini a probar, en orden. */
  geminiModels?: string[];
  /**
   * Validación opcional del JSON devuelto. Si lanza un error (por ejemplo,
   * porque el borrador no llega al mínimo de palabras), la cascada descarta
   * ese resultado y prueba el proveedor siguiente.
   */
  validate?: (data: Record<string, unknown>) => void | Promise<void>;
};

export type GenerateJsonWithCascadeResult = {
  data: Record<string, unknown>;
  provider: AiProvider;
};

type OpenAiPayload = {
  choices?: {
    message?: {
      content?: string | { text?: string }[];
    };
  }[];
  error?: { message?: string } | string;
  errors?: { message?: string }[];
};

type GeminiPayload = {
  candidates?: {
    content?: {
      parts?: { text?: string; thought?: boolean }[];
    };
  }[];
  error?: { message?: string };
  promptFeedback?: { blockReason?: string };
};

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function apiErrorMessage(payload: unknown) {
  if (!payload || typeof payload !== "object") return "";

  const record = payload as {
    error?: { message?: string } | string;
    errors?: { message?: string }[];
    message?: string;
  };

  if (typeof record.error === "string") return record.error.trim();
  if (record.error?.message) return record.error.message.trim();
  if (Array.isArray(record.errors)) {
    return record.errors
      .map((item) => item?.message?.trim() ?? "")
      .filter(Boolean)
      .join(" · ");
  }
  if (typeof record.message === "string") return record.message.trim();

  return "";
}

async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  timeoutMs: number,
  provider: string,
) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });
  const payload = (await response.json().catch(() => null)) as unknown;

  if (!response.ok) {
    const detail = apiErrorMessage(payload);
    const error = new Error(
      `${provider} respondió ${response.status}${detail ? `: ${detail}` : "."}`,
    );
    (error as Error & { status?: number }).status = response.status;
    throw error;
  }

  if (!payload) {
    throw new Error(`${provider} no devolvió una respuesta válida.`);
  }

  return payload;
}

/**
 * Limpia bloques markdown, prosa accidental y espacios antes de parsear. Si el
 * modelo envolvió el objeto en un bloque ```json, se recupera igual.
 */
function parseJsonObject(text: string): Record<string, unknown> {
  const withoutFences = text
    .replace(/^\uFEFF/, "")
    .replace(/```(?:json)?/gi, "")
    .trim();

  const candidates = [withoutFences];
  const start = withoutFences.indexOf("{");
  const end = withoutFences.lastIndexOf("}");

  if (start >= 0 && end > start) {
    candidates.push(withoutFences.slice(start, end + 1));
  }

  let lastError: Error | null = null;

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as unknown;

      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }

      lastError = new Error("La IA no devolvió un objeto JSON.");
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
    }
  }

  throw lastError ?? new Error("La IA no devolvió un objeto JSON válido.");
}

function readOpenAiText(payload: unknown) {
  const record = payload as OpenAiPayload;
  const content = record.choices?.[0]?.message?.content;

  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((part) => part?.text ?? "").join("");
  }

  return "";
}

function readGeminiText(payload: unknown) {
  const record = payload as GeminiPayload;
  const text =
    record.candidates?.[0]?.content?.parts
      ?.filter((part) => !part.thought && part.text)
      .map((part) => part.text)
      .join("") ?? "";

  if (!text && record.promptFeedback?.blockReason) {
    throw new Error(
      `Gemini bloqueó la respuesta (${record.promptFeedback.blockReason}).`,
    );
  }

  return text;
}

/**
 * Cascada de proveedores de IA para redacción de noticias:
 * Groq → Cloudflare Workers AI → Gemini.
 *
 * Devuelve el JSON crudo para que cada llamador aplique su propio
 * `normalizeDraft` y conserve intactas todas las reglas editoriales.
 */
export async function generateJsonWithCascade(
  options: GenerateJsonWithCascadeOptions,
): Promise<GenerateJsonWithCascadeResult> {
  const prompt = options.prompt.trim();
  if (!prompt) throw new Error("El prompt de IA está vacío.");

  const temperature = options.temperature ?? 0.4;
  const maxOutputTokens = options.maxOutputTokens ?? 8192;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const startedAt = Date.now();
  const totalTimeoutMs = Math.max(
    1_000,
    options.totalTimeoutMs ?? timeoutMs * 4,
  );
  const remainingMs = () => totalTimeoutMs - (Date.now() - startedAt);
  const attemptTimeoutMs = () => Math.min(timeoutMs, remainingMs());
  const failures: string[] = [];

  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (!groqKey) {
    console.warn("[ia] Groq omitido: falta GROQ_API_KEY.");
  } else if (attemptTimeoutMs() < 1_000) {
    console.warn("[ia] Groq omitido: se agotó el tiempo de la cascada.");
  } else {
    const model = process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;

    try {
      const payload = await postJson(
        GROQ_ENDPOINT,
        { Authorization: `Bearer ${groqKey}` },
        {
          model,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: prompt },
          ],
          temperature,
          max_tokens: maxOutputTokens,
          response_format: { type: "json_object" },
        },
        attemptTimeoutMs(),
        "Groq",
      );
      const text = readOpenAiText(payload);
      if (!text) throw new Error("Groq no devolvió texto.");

      const data = parseJsonObject(text);
      await options.validate?.(data);
      console.info(`[ia] Redacción generada con Groq (${model}).`);
      return { data, provider: "groq" };
    } catch (error) {
      const detail = errorMessage(error);
      failures.push(`Groq: ${detail}`);
      console.warn(`[ia] Groq falló (${detail}). Se prueba Cloudflare.`);
    }
  }

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const cloudflareToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!accountId || !cloudflareToken) {
    console.warn(
      "[ia] Cloudflare omitido: faltan CLOUDFLARE_ACCOUNT_ID y/o CLOUDFLARE_API_TOKEN.",
    );
  } else if (attemptTimeoutMs() < 1_000) {
    console.warn("[ia] Cloudflare omitido: se agotó el tiempo de la cascada.");
  } else {
    const model =
      process.env.CLOUDFLARE_MODEL?.trim() || DEFAULT_CLOUDFLARE_MODEL;
    const cloudflareTimeoutMs = Math.min(
      remainingMs(),
      Math.max(attemptTimeoutMs(), CLOUDFLARE_MIN_TIMEOUT_MS),
    );

    try {
      const payload = await postJson(
        CLOUDFLARE_ENDPOINT(accountId),
        { Authorization: `Bearer ${cloudflareToken}` },
        {
          model,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: prompt },
          ],
          temperature,
          max_tokens: Math.max(maxOutputTokens, 8192),
          response_format: { type: "json_object" },
        },
        cloudflareTimeoutMs,
        "Cloudflare Workers AI",
      );
      const text = readOpenAiText(payload);
      if (!text) throw new Error("Cloudflare no devolvió texto.");

      const data = parseJsonObject(text);
      await options.validate?.(data);
      console.info(
        `[ia] Redacción generada con Cloudflare Workers AI (${model}).`,
      );
      return { data, provider: "cloudflare" };
    } catch (error) {
      const detail = errorMessage(error);
      failures.push(`Cloudflare: ${detail}`);
      console.warn(`[ia] Cloudflare falló (${detail}). Se prueba Gemini.`);
    }
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiKey) {
    console.warn("[ia] Gemini omitido: falta GEMINI_API_KEY.");
  } else {
    const configured = (process.env.GEMINI_MODEL?.trim() || "").replace(
      /^models\//,
      "",
    );
    const models = [
      ...new Set(
        [
          configured,
          ...(options.geminiModels ?? DEFAULT_GEMINI_MODELS),
        ].filter(Boolean),
      ),
    ];

    for (const model of models) {
      if (attemptTimeoutMs() < 1_000) {
        failures.push(
          `Gemini ${model}: sin tiempo disponible en la cascada.`,
        );
        console.warn(
          `[ia] Gemini (${model}) omitido: se agotó el tiempo de la cascada.`,
        );
        break;
      }

      try {
        const payload = await postJson(
          GEMINI_ENDPOINT(model, geminiKey),
          {},
          {
            contents: [
              {
                role: "user",
                parts: [{ text: prompt }],
              },
            ],
            generationConfig: {
              temperature,
              topP: 0.9,
              maxOutputTokens,
              responseMimeType: "application/json",
              ...(options.responseSchema
                ? { responseSchema: options.responseSchema }
                : {}),
            },
          },
          attemptTimeoutMs(),
          `Gemini (${model})`,
        );
        const text = readGeminiText(payload);
        if (!text) throw new Error("Gemini no devolvió texto.");

        const data = parseJsonObject(text);
        await options.validate?.(data);
        console.info(`[ia] Redacción generada con Gemini (${model}).`);
        return { data, provider: "gemini" };
      } catch (error) {
        const detail = errorMessage(error);
        failures.push(`Gemini ${model}: ${detail}`);
        console.warn(
          `[ia] Gemini (${model}) falló (${detail}).${
            model === models[models.length - 1]
              ? ""
              : " Se prueba el modelo siguiente."
          }`,
        );
      }
    }
  }

  throw new Error(
    `Ningún proveedor de IA pudo generar la respuesta.${
      failures.length > 0 ? ` ${failures.join(" | ")}` : ""
    }`,
  );
}
