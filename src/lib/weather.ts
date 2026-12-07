/**
 * Clima real de Buenos Aires.
 *
 * Usa Open-Meteo, que no requiere clave. El dato se guarda en memoria durante
 * 15 minutos y, si la API falla, se devuelve el último dato real disponible.
 * Nunca se inventa una temperatura fija.
 */

const WEATHER_URL =
  "https://api.open-meteo.com/v1/forecast?latitude=-34.6037&longitude=-58.3816&current=temperature_2m,weather_code,is_day,relative_humidity_2m,wind_speed_10m&timezone=America%2FArgentina%2FBuenos_Aires";
const TIMEOUT_MS = 8_000;
const CACHE_TTL_MS = 15 * 60 * 1000;

export type WeatherKind =
  | "sun"
  | "partly"
  | "cloud"
  | "rain"
  | "storm"
  | "snow"
  | "fog";

export type Weather = {
  temperature: number;
  code: number;
  kind: WeatherKind;
  label: string;
  humidity: number | null;
  wind: number | null;
  isDay: boolean;
  observedAt: string;
};

type OpenMeteoResponse = {
  current?: {
    time?: string;
    temperature_2m?: number;
    weather_code?: number;
    is_day?: number;
    relative_humidity_2m?: number;
    wind_speed_10m?: number;
  };
};

let cache: { data: Weather; expiresAt: number } | null = null;

function describe(code: number, isDay: boolean): { kind: WeatherKind; label: string } {
  if (code === 0) return { kind: "sun", label: isDay ? "Despejado" : "Cielo claro" };
  if (code === 1 || code === 2) {
    return { kind: "partly", label: "Parcialmente nublado" };
  }
  if (code === 3) return { kind: "cloud", label: "Nublado" };
  if (code === 45 || code === 48) return { kind: "fog", label: "Niebla" };
  if (code >= 51 && code <= 57) return { kind: "rain", label: "Llovizna" };
  if (code >= 61 && code <= 67) return { kind: "rain", label: "Lluvia" };
  if (code >= 71 && code <= 77) return { kind: "snow", label: "Nieve" };
  if (code >= 80 && code <= 82) return { kind: "rain", label: "Chaparrones" };
  if (code === 85 || code === 86) return { kind: "snow", label: "Nevadas" };
  if (code >= 95) return { kind: "storm", label: "Tormenta" };

  return { kind: "cloud", label: "Variable" };
}

export async function getWeather(): Promise<Weather | null> {
  const now = Date.now();
  if (cache && now < cache.expiresAt) return cache.data;

  try {
    const response = await fetch(WEATHER_URL, {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { Accept: "application/json" },
    });

    if (!response.ok) throw new Error(`Open-Meteo respondió ${response.status}.`);

    const payload = (await response.json()) as OpenMeteoResponse;
    const current = payload.current;
    const temperature = Number(current?.temperature_2m);
    const code = Number(current?.weather_code);

    if (!Number.isFinite(temperature) || !Number.isFinite(code)) {
      throw new Error("Open-Meteo no devolvió temperatura válida.");
    }

    const isDay = current?.is_day !== 0;
    const { kind, label } = describe(code, isDay);
    const data: Weather = {
      temperature: Math.round(temperature),
      code,
      kind,
      label,
      humidity: Number.isFinite(Number(current?.relative_humidity_2m))
        ? Math.round(Number(current?.relative_humidity_2m))
        : null,
      wind: Number.isFinite(Number(current?.wind_speed_10m))
        ? Math.round(Number(current?.wind_speed_10m))
        : null,
      isDay,
      observedAt: current?.time ?? new Date().toISOString(),
    };

    cache = { data, expiresAt: now + CACHE_TTL_MS };
    return data;
  } catch (error) {
    console.warn(
      "[clima] No se pudo actualizar Open-Meteo.",
      error instanceof Error ? error.message : error,
    );

    // Un dato real viejo es mejor que una temperatura inventada.
    return cache?.data ?? null;
  }
}
