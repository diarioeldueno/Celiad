import { createHmac, randomBytes } from "node:crypto";
import { buildInstagramAssets, buildInstagramArticleUrl } from "./instagram";
import type { NewsArticle } from "./news-types";
import type {
  InstagramChannelConfig,
  XChannelConfig,
} from "./social-config";

const API_TIMEOUT_MS = 20_000;
const X_MAX_CHARACTERS = 280;
const X_URL_CHARACTER_COUNT = 23;
const MAX_ERROR_LENGTH = 500;

export type SocialPublishFailure = {
  status: "failed";
  message: string;
  retryable: boolean;
  retryAfterMs?: number;
  /** ID ya publicado antes de fallar el siguiente paso (p. ej. post de IG). */
  partialExternalId?: string | null;
};

export type SocialPublishOutcome =
  | {
      status: "published";
      externalId: string | null;
      secondaryExternalId?: string | null;
    }
  | SocialPublishFailure;

function truncateError(message: string) {
  const normalized = message.replace(/\s+/g, " ").trim();
  if (normalized.length <= MAX_ERROR_LENGTH) return normalized;
  return `${normalized.slice(0, MAX_ERROR_LENGTH - 1)}…`;
}

function parseRetryAfterMs(headers: Headers) {
  const candidates: number[] = [];
  const retryAfter = headers.get("retry-after")?.trim();
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) {
      candidates.push(seconds * 1000);
    } else {
      const date = new Date(retryAfter).getTime();
      if (Number.isFinite(date)) {
        candidates.push(Math.max(0, date - Date.now()));
      }
    }
  }

  const reset = headers.get("x-rate-limit-reset")?.trim();
  if (reset) {
    const epochSeconds = Number(reset);
    if (Number.isFinite(epochSeconds) && epochSeconds > 0) {
      candidates.push(Math.max(0, epochSeconds * 1000 - Date.now()));
    }
  }

  if (candidates.length === 0) return undefined;
  return Math.max(...candidates);
}

function extractMessage(bodyText: string, label: string) {
  try {
    const parsed: unknown = JSON.parse(bodyText);
    if (parsed && typeof parsed === "object") {
      const record = parsed as Record<string, unknown>;
      const errors = record.errors;
      if (Array.isArray(errors) && errors.length > 0) {
        const first = errors[0];
        if (first && typeof first === "object") {
          const message = (first as Record<string, unknown>).message;
          if (typeof message === "string" && message.trim()) {
            return `${label}: ${message.trim()}`;
          }
        }
      }

      const error = record.error;
      if (error && typeof error === "object") {
        const message = (error as Record<string, unknown>).message;
        if (typeof message === "string" && message.trim()) {
          return `${label}: ${message.trim()}`;
        }
      }

      for (const key of ["detail", "title", "message", "error_description"]) {
        const value = record[key];
        if (typeof value === "string" && value.trim()) {
          return `${label}: ${value.trim()}`;
        }
      }
    }
  } catch {
    // El cuerpo no es JSON; se usa el texto recortado.
  }

  const fallback = bodyText.trim();
  return fallback ? `${label}: ${fallback}` : `${label}: error de API`;
}

function isTransientGraphError(bodyText: string) {
  try {
    const parsed: unknown = JSON.parse(bodyText);
    if (!parsed || typeof parsed !== "object") return false;
    const error = (parsed as Record<string, unknown>).error;
    if (!error || typeof error !== "object") return false;
    const record = error as Record<string, unknown>;
    if (record.is_transient === true) return true;
    const subcode = Number(record.error_subcode);
    if (
      subcode === 2207027 ||
      subcode === 9007 ||
      subcode === 2207032
    ) {
      return true;
    }
    const message = typeof record.message === "string" ? record.message : "";
    return /not ready|not available|processing|please wait|try again|temporarily/i.test(
      message,
    );
  } catch {
    return false;
  }
}

function parseHttpFailure({
  label,
  status,
  headers,
  bodyText,
  transientHint = false,
}: {
  label: string;
  status: number;
  headers: Headers;
  bodyText: string;
  transientHint?: boolean;
}): SocialPublishFailure {
  const retryable =
    transientHint ||
    status === 408 ||
    status === 425 ||
    status === 429 ||
    status >= 500;

  return {
    status: "failed",
    message: truncateError(`HTTP ${status} · ${extractMessage(bodyText, label)}`),
    retryable,
    retryAfterMs: parseRetryAfterMs(headers),
  };
}

function parseNetworkFailure(label: string, error: unknown): SocialPublishFailure {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "Error de red desconocido";

  return {
    status: "failed",
    message: truncateError(`${label}: ${message}`),
    retryable: true,
  };
}

function percentEncode(value: string) {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (character) =>
      `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/**
 * Firma OAuth 1.0a (HMAC-SHA1) para publicar en X con las credenciales de
 * usuario. El cuerpo JSON no forma parte de la firma; solo los parámetros
 * OAuth de la cabecera.
 */
function buildOAuth1Header({
  method,
  url,
  apiKey,
  apiSecret,
  accessToken,
  accessTokenSecret,
}: {
  method: string;
  url: string;
  apiKey: string;
  apiSecret: string;
  accessToken: string;
  accessTokenSecret: string;
}) {
  const oauthParams: Record<string, string> = {
    oauth_consumer_key: apiKey,
    oauth_nonce: randomBytes(16).toString("hex"),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: String(Math.floor(Date.now() / 1000)),
    oauth_token: accessToken,
    oauth_version: "1.0",
  };

  const parameterString = Object.keys(oauthParams)
    .sort()
    .map(
      (key) =>
        `${percentEncode(key)}=${percentEncode(oauthParams[key])}`,
    )
    .join("&");

  const signatureBase = [
    method.toUpperCase(),
    percentEncode(url),
    percentEncode(parameterString),
  ].join("&");

  const signingKey = `${percentEncode(apiSecret)}&${percentEncode(
    accessTokenSecret,
  )}`;
  const signature = createHmac("sha1", signingKey)
    .update(signatureBase)
    .digest("base64");

  const headerParams: Record<string, string> = {
    ...oauthParams,
    oauth_signature: signature,
  };

  return `OAuth ${Object.keys(headerParams)
    .sort()
    .map(
      (key) =>
        `${percentEncode(key)}="${percentEncode(headerParams[key])}"`,
    )
    .join(", ")}`;
}

/**
 * Texto para X: título recortado si hace falta y URL directa oficial. X
 * cuenta cualquier enlace como 23 caracteres (t.co), por eso el recorte usa
 * ese valor en lugar de la longitud real de la URL.
 */
export function buildXTweetText(article: Pick<NewsArticle, "title" | "slug">) {
  const url = buildInstagramArticleUrl(article);
  const rawTitle = article.title.replace(/\s+/g, " ").trim() || "Noticia";
  const available = X_MAX_CHARACTERS - X_URL_CHARACTER_COUNT - 2;
  const title =
    rawTitle.length > available
      ? `${rawTitle.slice(0, Math.max(0, available - 1)).trimEnd()}…`
      : rawTitle;

  return `${title}\n\n${url}`;
}

export async function publishToX({
  article,
  config,
}: {
  article: NewsArticle;
  config: XChannelConfig;
}): Promise<SocialPublishOutcome> {
  const url = `${config.apiBaseUrl}/2/tweets`;
  const { credentials } = config;

  if (!config.configured) {
    return {
      status: "failed",
      message: "X no está configurado.",
      retryable: false,
    };
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  const hasOAuth1 = Boolean(
    credentials.apiKey &&
      credentials.apiSecret &&
      credentials.accessToken &&
      credentials.accessTokenSecret,
  );

  if (hasOAuth1) {
    headers.Authorization = buildOAuth1Header({
      method: "POST",
      url,
      apiKey: credentials.apiKey,
      apiSecret: credentials.apiSecret,
      accessToken: credentials.accessToken,
      accessTokenSecret: credentials.accessTokenSecret,
    });
  } else {
    headers.Authorization = `Bearer ${credentials.oauth2AccessToken}`;
  }

  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({ text: buildXTweetText(article) }),
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
      cache: "no-store",
    });
    const bodyText = await response.text().catch(() => "");

    if (!response.ok) {
      return parseHttpFailure({
        label: "X",
        status: response.status,
        headers: response.headers,
        bodyText,
      });
    }

    let externalId: string | null = null;
    try {
      const parsed: unknown = JSON.parse(bodyText);
      if (parsed && typeof parsed === "object") {
        const data = (parsed as Record<string, unknown>).data;
        if (data && typeof data === "object") {
          const id = (data as Record<string, unknown>).id;
          if (typeof id === "string" && id.trim()) externalId = id.trim();
        }
      }
    } catch {
      // La publicación pudo completarse aunque la respuesta no sea JSON.
    }

    return { status: "published", externalId };
  } catch (error) {
    return parseNetworkFailure("X", error);
  }
}

async function graphPost({
  config,
  path,
  params,
  label,
}: {
  config: InstagramChannelConfig;
  path: "media" | "media_publish";
  params: Record<string, string>;
  label: string;
}): Promise<
  | { ok: true; json: unknown }
  | { ok: false; failure: SocialPublishFailure }
> {
  const url = `${config.apiBaseUrl}/${encodeURIComponent(
    config.credentials.graphVersion,
  )}/${encodeURIComponent(config.credentials.userId)}/${path}`;
  const body = new URLSearchParams({
    ...params,
    access_token: config.credentials.accessToken,
  });

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: body.toString(),
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
      cache: "no-store",
    });
    const bodyText = await response.text().catch(() => "");

    if (!response.ok) {
      return {
        ok: false,
        failure: parseHttpFailure({
          label,
          status: response.status,
          headers: response.headers,
          bodyText,
          transientHint: isTransientGraphError(bodyText),
        }),
      };
    }

    try {
      return { ok: true, json: JSON.parse(bodyText) as unknown };
    } catch {
      return {
        ok: true,
        json: null,
      };
    }
  } catch (error) {
    return { ok: false, failure: parseNetworkFailure("Instagram", error) };
  }
}

function readGraphId(json: unknown) {
  if (!json || typeof json !== "object") return null;
  const id = (json as Record<string, unknown>).id;
  return typeof id === "string" && id.trim() ? id.trim() : null;
}

async function createInstagramContainer({
  config,
  params,
  label,
}: {
  config: InstagramChannelConfig;
  params: Record<string, string>;
  label: string;
}) {
  const result = await graphPost({
    config,
    path: "media",
    params,
    label,
  });

  if (!result.ok) return { ok: false as const, failure: result.failure };

  const id = readGraphId(result.json);
  if (!id) {
    return {
      ok: false as const,
      failure: {
        status: "failed" as const,
        message: `${label}: la API no devolvió el ID del contenedor.`,
        retryable: false,
      },
    };
  }

  return { ok: true as const, id };
}

async function publishInstagramContainer({
  config,
  creationId,
  label,
}: {
  config: InstagramChannelConfig;
  creationId: string;
  label: string;
}) {
  const result = await graphPost({
    config,
    path: "media_publish",
    params: { creation_id: creationId },
    label,
  });

  if (!result.ok) return { ok: false as const, failure: result.failure };

  const id = readGraphId(result.json);
  if (!id) {
    return {
      ok: false as const,
      failure: {
        status: "failed" as const,
        message: `${label}: la API no devolvió el ID publicado.`,
        retryable: false,
      },
    };
  }

  return { ok: true as const, id };
}

/**
 * Publica en Instagram el post de feed (1080×1350) con el caption completo y
 * la historia (1080×1920). Si el post ya se había publicado en un intento
 * anterior (`existingPostMediaId`), solo completa la historia para no
 * duplicar el post.
 */
export async function publishToInstagram({
  article,
  config,
  existingPostMediaId,
}: {
  article: NewsArticle;
  config: InstagramChannelConfig;
  existingPostMediaId?: string | null;
}): Promise<SocialPublishOutcome> {
  if (!config.configured) {
    return {
      status: "failed",
      message: "Instagram no está configurado.",
      retryable: false,
    };
  }

  const assets = buildInstagramAssets(article);
  let postMediaId = existingPostMediaId?.trim() || null;

  if (!postMediaId) {
    const postContainer = await createInstagramContainer({
      config,
      label: "Instagram (post)",
      params: {
        image_url: assets.post.url,
        caption: assets.caption,
      },
    });

    if (!postContainer.ok) {
      return { ...postContainer.failure, partialExternalId: null };
    }

    const postPublished = await publishInstagramContainer({
      config,
      creationId: postContainer.id,
      label: "Instagram (post)",
    });

    if (!postPublished.ok) {
      return { ...postPublished.failure, partialExternalId: null };
    }

    postMediaId = postPublished.id;
  }

  const storyContainer = await createInstagramContainer({
    config,
    label: "Instagram (historia)",
    params: {
      image_url: assets.story.url,
      media_type: "STORIES",
    },
  });

  if (!storyContainer.ok) {
    return {
      ...storyContainer.failure,
      partialExternalId: postMediaId,
    };
  }

  const storyPublished = await publishInstagramContainer({
    config,
    creationId: storyContainer.id,
    label: "Instagram (historia)",
  });

  if (!storyPublished.ok) {
    return {
      ...storyPublished.failure,
      partialExternalId: postMediaId,
    };
  }

  return {
    status: "published",
    externalId: postMediaId,
    secondaryExternalId: storyPublished.id,
  };
}
