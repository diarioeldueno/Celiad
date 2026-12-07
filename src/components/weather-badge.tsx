import { connection } from "next/server";
import { getWeather, type WeatherKind } from "@/lib/weather";

function WeatherIcon({ kind }: { kind: WeatherKind }) {
  const common = {
    "aria-hidden": true,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: "h-3.5 w-3.5",
  };

  if (kind === "sun") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="3.5" />
        <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
      </svg>
    );
  }

  if (kind === "rain" || kind === "storm") {
    return (
      <svg {...common}>
        <path d="M7 15.5h9a3.5 3.5 0 0 0 .4-6.98A5 5 0 0 0 7.1 9.6 3 3 0 0 0 7 15.5Z" />
        <path d="M8 18.5 7 21M12 18.5 11 21M16 18.5 15 21" />
        {kind === "storm" && <path d="m12 13-1.2 2.2h2.4L12 17" />}
      </svg>
    );
  }

  if (kind === "snow") {
    return (
      <svg {...common}>
        <path d="M7 14.5h9a3.5 3.5 0 0 0 .4-6.98A5 5 0 0 0 7.1 8.6 3 3 0 0 0 7 14.5Z" />
        <path d="M8 18h.01M12 20h.01M16 18h.01" />
      </svg>
    );
  }

  if (kind === "fog") {
    return (
      <svg {...common}>
        <path d="M5 9.5h14M4 13h16M6 16.5h12" />
      </svg>
    );
  }

  if (kind === "partly") {
    return (
      <svg {...common}>
        <circle cx="8" cy="8" r="2.6" />
        <path d="M8 2.8v1.4M2.8 8h1.4M4.3 4.3l1 1M11.7 4.3l-1 1" />
        <path d="M9 18h8a3 3 0 0 0 .3-5.98A4.4 4.4 0 0 0 9 13.2 2.6 2.6 0 0 0 9 18Z" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <path d="M7 17.5h9a3.5 3.5 0 0 0 .4-6.98A5 5 0 0 0 7.1 11.6 3 3 0 0 0 7 17.5Z" />
    </svg>
  );
}

export async function WeatherBadge() {
  await connection();

  const weather = await getWeather();

  if (!weather) {
    return (
      <span
        data-weather-source="unavailable"
        className="hidden items-center gap-1.5 text-white/45 md:flex"
        title="No se pudo actualizar el clima de Buenos Aires"
      >
        Clima no disponible
      </span>
    );
  }

  const detail = [
    weather.label,
    weather.humidity !== null ? `${weather.humidity}% de humedad` : null,
    weather.wind !== null ? `viento ${weather.wind} km/h` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <span
      data-weather-source="open-meteo"
      data-temperature={weather.temperature}
      className="hidden items-center gap-1.5 text-white/65 md:flex"
      title={`Buenos Aires: ${detail}`}
      aria-label={`Clima en Buenos Aires: ${weather.temperature} grados, ${detail}`}
    >
      <WeatherIcon kind={weather.kind} />
      <span>{weather.temperature}°C</span>
      <span className="hidden max-w-36 truncate text-[9px] font-medium normal-case tracking-normal text-white/40 xl:inline">
        {weather.label}
      </span>
    </span>
  );
}

export function WeatherSkeleton() {
  return (
    <span
      aria-hidden="true"
      className="hidden h-3 w-20 animate-pulse rounded-sm bg-white/15 md:inline-block"
    />
  );
}
