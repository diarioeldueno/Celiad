/**
 * Configuración del encolado y del rate limiter para X e Instagram.
 *
 * Todo se lee en tiempo de ejecución desde variables de entorno para poder
 * ajustar cupos, intervalos y reintentos sin tocar el código. Las cuentas de X
 * y de Instagram tienen cupos, contadores y backoff independientes.
 */

const DEFAULT_X_MIN_INTERVAL_MINUTES = 45;
const DEFAULT_X_MAX_PER_DAY = 12;
const DEFAULT_IG_MIN_INTERVAL_MINUTES = 60;
const DEFAULT_IG_MAX_PER_DAY = 6;
const DEFAULT_RETRY_BASE_MINUTES = 15;
const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_MAX_PER_RUN = 5;
const DEFAULT_POLL_MINUTES = 5;
const DEFAULT_X_API_BASE_URL = "https://api.x.com";
const DEFAULT_GRAPH_API_BASE_URL = "https://graph.facebook.com";
const DEFAULT_GRAPH_API_VERSION = "v23.0";
const MAX_RETRY_DELAY_MS = 24 * 60 * 60 * 1000;

function readEnv(name: string) {
  return process.env[name]?.trim() ?? "";
}

function parseNumber(
  raw: string,
  fallback: number,
  options: { integer?: boolean; min?: number } = {},
) {
  if (!raw) return fallback;

  const parsed = options.integer ? Number.parseInt(raw, 10) : Number(raw);
  if (!Number.isFinite(parsed)) return fallback;

  const min = options.min ?? 0;
  if (parsed < min) return fallback;

  return parsed;
}

function parseUrl(raw: string, fallback: string) {
  const candidate = raw || fallback;

  try {
    const url = new URL(candidate);
    if (url.protocol !== "http:" && url.protocol !== "https:") return fallback;
    return url.toString().replace(/\/+$/, "");
  } catch {
    return fallback;
  }
}

export type XCredentials = {
  apiKey: string;
  apiSecret: string;
  accessToken: string;
  accessTokenSecret: string;
  oauth2AccessToken: string;
};

export type InstagramCredentials = {
  userId: string;
  accessToken: string;
  graphVersion: string;
};

export type ChannelRateConfig = {
  minIntervalMinutes: number;
  minIntervalMs: number;
  maxPerDay: number;
  retryBaseMinutes: number;
  retryBaseMs: number;
  maxAttempts: number;
  maxRetryDelayMs: number;
};

export type XChannelConfig = ChannelRateConfig & {
  apiBaseUrl: string;
  credentials: XCredentials;
  configured: boolean;
};

export type InstagramChannelConfig = ChannelRateConfig & {
  apiBaseUrl: string;
  credentials: InstagramCredentials;
  configured: boolean;
};

export type SocialQueueConfig = {
  enabled: boolean;
  maxPerRun: number;
  pollMinutes: number;
  x: XChannelConfig;
  ig: InstagramChannelConfig;
};

export function isSocialQueueEnabled() {
  const raw = readEnv("SOCIAL_QUEUE_ENABLED").toLowerCase();
  return raw !== "0" && raw !== "false" && raw !== "off";
}

function sharedRetryBaseMinutes() {
  return parseNumber(readEnv("SOCIAL_RETRY_BASE_MINUTES"), DEFAULT_RETRY_BASE_MINUTES, {
    min: 0,
  });
}

function readXCredentials(): XCredentials {
  return {
    apiKey: readEnv("X_API_KEY") || readEnv("TWITTER_API_KEY"),
    apiSecret: readEnv("X_API_SECRET") || readEnv("TWITTER_API_SECRET"),
    accessToken: readEnv("X_ACCESS_TOKEN") || readEnv("TWITTER_ACCESS_TOKEN"),
    accessTokenSecret:
      readEnv("X_ACCESS_TOKEN_SECRET") ||
      readEnv("TWITTER_ACCESS_TOKEN_SECRET"),
    oauth2AccessToken: readEnv("X_OAUTH2_ACCESS_TOKEN"),
  };
}

function readInstagramCredentials(): InstagramCredentials {
  return {
    userId: readEnv("INSTAGRAM_USER_ID") || readEnv("IG_USER_ID"),
    accessToken:
      readEnv("INSTAGRAM_ACCESS_TOKEN") || readEnv("IG_ACCESS_TOKEN"),
    graphVersion:
      readEnv("INSTAGRAM_GRAPH_API_VERSION") || DEFAULT_GRAPH_API_VERSION,
  };
}

export function isXConfigured(credentials = readXCredentials()) {
  const hasOAuth1 = Boolean(
    credentials.apiKey &&
      credentials.apiSecret &&
      credentials.accessToken &&
      credentials.accessTokenSecret,
  );

  return hasOAuth1 || Boolean(credentials.oauth2AccessToken);
}

export function isInstagramConfigured(
  credentials = readInstagramCredentials(),
) {
  return Boolean(credentials.userId && credentials.accessToken);
}

export function getSocialQueueConfig(): SocialQueueConfig {
  const xCredentials = readXCredentials();
  const igCredentials = readInstagramCredentials();
  const sharedRetry = sharedRetryBaseMinutes();
  const maxAttempts = parseNumber(
    readEnv("SOCIAL_QUEUE_MAX_ATTEMPTS"),
    DEFAULT_MAX_ATTEMPTS,
    { integer: true, min: 1 },
  );

  const xMinIntervalMinutes = parseNumber(
    readEnv("X_MIN_INTERVAL_MINUTES"),
    DEFAULT_X_MIN_INTERVAL_MINUTES,
    { min: 0 },
  );
  const igMinIntervalMinutes = parseNumber(
    readEnv("IG_MIN_INTERVAL_MINUTES"),
    DEFAULT_IG_MIN_INTERVAL_MINUTES,
    { min: 0 },
  );
  const xRetryBaseMinutes = parseNumber(
    readEnv("X_RETRY_BASE_MINUTES"),
    sharedRetry,
    { min: 0 },
  );
  const igRetryBaseMinutes = parseNumber(
    readEnv("IG_RETRY_BASE_MINUTES"),
    sharedRetry,
    { min: 0 },
  );

  return {
    enabled: isSocialQueueEnabled(),
    maxPerRun: parseNumber(
      readEnv("SOCIAL_QUEUE_MAX_PER_RUN"),
      DEFAULT_MAX_PER_RUN,
      { integer: true, min: 1 },
    ),
    pollMinutes: parseNumber(
      readEnv("SOCIAL_SCHEDULER_POLL_MINUTES"),
      DEFAULT_POLL_MINUTES,
      { integer: true, min: 1 },
    ),
    x: {
      minIntervalMinutes: xMinIntervalMinutes,
      minIntervalMs: xMinIntervalMinutes * 60 * 1000,
      maxPerDay: parseNumber(
        readEnv("X_MAX_POSTS_PER_DAY"),
        DEFAULT_X_MAX_PER_DAY,
        { integer: true, min: 1 },
      ),
      retryBaseMinutes: xRetryBaseMinutes,
      retryBaseMs: xRetryBaseMinutes * 60 * 1000,
      maxAttempts,
      maxRetryDelayMs: MAX_RETRY_DELAY_MS,
      apiBaseUrl: parseUrl(
        readEnv("X_API_BASE_URL"),
        DEFAULT_X_API_BASE_URL,
      ),
      credentials: xCredentials,
      configured: isXConfigured(xCredentials),
    },
    ig: {
      minIntervalMinutes: igMinIntervalMinutes,
      minIntervalMs: igMinIntervalMinutes * 60 * 1000,
      maxPerDay: parseNumber(
        readEnv("IG_MAX_POSTS_PER_DAY"),
        DEFAULT_IG_MAX_PER_DAY,
        { integer: true, min: 1 },
      ),
      retryBaseMinutes: igRetryBaseMinutes,
      retryBaseMs: igRetryBaseMinutes * 60 * 1000,
      maxAttempts,
      maxRetryDelayMs: MAX_RETRY_DELAY_MS,
      apiBaseUrl: parseUrl(
        readEnv("INSTAGRAM_GRAPH_API_BASE_URL"),
        DEFAULT_GRAPH_API_BASE_URL,
      ),
      credentials: igCredentials,
      configured: isInstagramConfigured(igCredentials),
    },
  };
}

/**
 * Backoff exponencial: base * 2^(attempt-1), acotado a 24 horas. Si la API
 * devuelve Retry-After, se respeta el mayor entre ambos valores.
 */
export function computeRetryDelayMs({
  attempt,
  baseMs,
  retryAfterMs,
  maxDelayMs,
}: {
  attempt: number;
  baseMs: number;
  retryAfterMs?: number;
  maxDelayMs: number;
}) {
  const safeAttempt = Math.max(1, attempt);
  const exponential = baseMs * 2 ** (safeAttempt - 1);
  const requested = retryAfterMs ?? 0;
  const delay = Math.max(exponential, requested);

  return Math.min(Math.max(0, delay), maxDelayMs);
}
