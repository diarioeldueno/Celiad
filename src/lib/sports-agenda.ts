import { promises as fs } from "node:fs";
import path from "node:path";
import { AR_TIME_ZONE, getDateKey, getInitials } from "./format";

const DATA_DIR = path.join(process.cwd(), "data");
const AGENDA_BACKUP_FILE = path.join(DATA_DIR, "agenda-cache.json");
const CACHE_TTL_MS = 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 12_000;
const REQUEST_SPACING_MS = 350;
const MAX_MATCHES = 8;
const MIN_MATCHES = 6;

const BROWSER_HEADERS = {
  Accept: "application/json,text/plain,*/*",
  "Accept-Language": "es-AR,es;q=0.9,en;q=0.8",
  Referer: "https://www.espn.com/",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

type LeagueConfig = {
  id: string;
  name: string;
  priority: number;
};

type TrackedLeague = LeagueConfig & {
  aliases: RegExp;
};

/**
 * Competencias que el diario sigue. El nombre es el que se muestra en la
 * agenda y `aliases` reconoce las variantes que devuelve ESPN en altGameNote.
 */
const TRACKED_LEAGUES: TrackedLeague[] = [
  {
    id: "arg.1",
    name: "Liga Profesional",
    priority: 100,
    aliases: /argentine lpf|argentine liga profesional|liga profesional argentina/i,
  },
  {
    id: "arg.2",
    name: "Primera Nacional",
    priority: 96,
    aliases: /argentine primera nacional|primera nacional argentina/i,
  },
  {
    id: "arg.copa",
    name: "Copa Argentina",
    priority: 94,
    aliases: /copa argentina/i,
  },
  {
    id: "conmebol.libertadores",
    name: "Copa Libertadores",
    priority: 90,
    aliases: /libertadores/i,
  },
  {
    id: "conmebol.sudamericana",
    name: "Copa Sudamericana",
    priority: 88,
    aliases: /sudamericana/i,
  },
  {
    id: "uefa.champions",
    name: "Champions League",
    priority: 82,
    aliases: /uefa champions league|uefa champions/i,
  },
  {
    id: "uefa.europa",
    name: "Europa League",
    priority: 78,
    aliases: /uefa europa league|uefa europa/i,
  },
  {
    id: "eng.1",
    name: "Premier League",
    priority: 70,
    aliases: /english premier league|english premier/i,
  },
  {
    id: "esp.1",
    name: "La Liga",
    priority: 68,
    aliases: /spanish laliga|spanish la liga|spanish primera/i,
  },
  {
    id: "esp.copa_del_rey",
    name: "Copa del Rey",
    priority: 67,
    aliases: /copa del rey/i,
  },
  {
    id: "ita.1",
    name: "Serie A",
    priority: 66,
    aliases: /italian serie a/i,
  },
  {
    id: "ita.coppa_italia",
    name: "Coppa Italia",
    priority: 65,
    aliases: /coppa italia/i,
  },
  {
    id: "ger.1",
    name: "Bundesliga",
    priority: 64,
    aliases: /german bundesliga/i,
  },
  {
    id: "fra.1",
    name: "Ligue 1",
    priority: 62,
    aliases: /french ligue 1/i,
  },
  {
    id: "bra.1",
    name: "Brasileirão",
    priority: 60,
    aliases: /brazilian serie a|brasileir/i,
  },
  {
    id: "mex.1",
    name: "Liga MX",
    priority: 58,
    aliases: /liga mx|mexican liga/i,
  },
  {
    id: "fifa.u17",
    name: "Mundial Sub-17",
    priority: 56,
    aliases: /fifa u-17|fifa under-17/i,
  },
];

const ARGENTINE_LEAGUES = TRACKED_LEAGUES.filter((league) =>
  league.id.startsWith("arg."),
);

const TOP_INTERNATIONAL_LEAGUES = TRACKED_LEAGUES.filter(
  (league) =>
    league.id === "eng.1" ||
    league.id === "esp.1" ||
    league.id === "ita.1" ||
    league.id === "ger.1" ||
    league.id === "fra.1" ||
    league.id === "conmebol.libertadores" ||
    league.id === "conmebol.sudamericana" ||
    league.id === "uefa.champions" ||
    league.id === "uefa.europa",
);

export type AgendaTeam = {
  name: string;
  shortName: string;
  logo: string;
  initials: string;
};

export type AgendaMatch = {
  id: string;
  league: string;
  priority: number;
  date: string;
  dateKey: string;
  isToday: boolean;
  dayLabel: string;
  timeLabel: string;
  status: "pre" | "in" | "post";
  statusLabel: string;
  home: AgendaTeam;
  away: AgendaTeam;
  homeScore: string;
  awayScore: string;
  venue: string;
  referee: string;
};

export type SportsAgenda = {
  generatedAt: string;
  todayKey: string;
  todayLabel: string;
  matches: AgendaMatch[];
  source: "espn" | "backup";
};

type EspnTeam = {
  displayName?: string;
  shortDisplayName?: string;
  name?: string;
  abbreviation?: string;
  logo?: string;
};

type EspnCompetitor = {
  homeAway?: string;
  score?: string;
  team?: EspnTeam;
};

type EspnOfficial = {
  displayName?: string;
  position?: { displayName?: string };
  role?: { name?: string };
};

type EspnEvent = {
  id?: string;
  date?: string;
  competitions?: {
    altGameNote?: string;
    status?: {
      type?: {
        state?: string;
        shortDetail?: string;
        detail?: string;
      };
    };
    venue?: {
      fullName?: string;
      address?: { city?: string };
    };
    competitors?: EspnCompetitor[];
    officials?: EspnOfficial[];
  }[];
  officials?: EspnOfficial[];
};

type EspnScoreboard = {
  events?: EspnEvent[];
};

let memoryCache: {
  todayKey: string;
  expiresAt: number;
  agenda: SportsAgenda;
} | null = null;

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatTodayLabel(date = new Date()) {
  const formatted = new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: AR_TIME_ZONE,
  }).format(date);

  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function formatDayLabel(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Fecha a confirmar";

  const formatted = new Intl.DateTimeFormat("es-AR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: AR_TIME_ZONE,
  }).format(date);

  const clean = formatted.replace(/\./g, "").replace(/\s+/g, " ").trim();
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function formatTimeLabel(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "--:--";

  return new Intl.DateTimeFormat("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: AR_TIME_ZONE,
  }).format(date);
}

function toTeam(team: EspnTeam | undefined): AgendaTeam {
  const name =
    team?.displayName?.trim() ||
    team?.shortDisplayName?.trim() ||
    team?.name?.trim() ||
    "Equipo a confirmar";

  return {
    name,
    shortName:
      team?.shortDisplayName?.trim() ||
      team?.abbreviation?.trim() ||
      name,
    logo: team?.logo?.trim() || "",
    initials: getInitials(name),
  };
}

function findReferee(officials: EspnOfficial[] | undefined) {
  if (!officials || officials.length === 0) return "A confirmar";

  const referee = officials.find((official) => {
    const role = `${official.role?.name ?? ""} ${
      official.position?.displayName ?? ""
    }`.toLowerCase();
    return role.includes("referee") || role.includes("árbitro");
  });

  return (
    referee?.displayName?.trim() ||
    officials[0]?.displayName?.trim() ||
    "A confirmar"
  );
}

function parseEvent(event: EspnEvent, league: LeagueConfig): AgendaMatch | null {
  const competition = event.competitions?.[0];
  const date = event.date?.trim() ?? "";
  const dateValue = new Date(date);

  if (!date || !Number.isFinite(dateValue.getTime()) || !competition) {
    return null;
  }

  const competitors = competition.competitors ?? [];
  const home = competitors.find((item) => item.homeAway === "home");
  const away = competitors.find((item) => item.homeAway === "away");

  if (!home?.team || !away?.team) return null;

  const state = competition.status?.type?.state;
  const status = state === "in" ? "in" : state === "post" ? "post" : "pre";
  const timeLabel = formatTimeLabel(date);
  const statusLabel =
    status === "in"
      ? "En juego"
      : status === "post"
        ? "Finalizado"
        : timeLabel;

  const venueName = competition.venue?.fullName?.trim() || "";
  const city = competition.venue?.address?.city?.trim() || "";
  const venue = venueName
    ? city && !venueName.toLowerCase().includes(city.toLowerCase())
      ? `${venueName}, ${city}`
      : venueName
    : "Estadio a confirmar";

  return {
    id:
      event.id?.trim() ||
      `${league.id}-${date}-${home.team.displayName}-${away.team.displayName}`,
    league: league.name,
    priority: league.priority,
    date,
    dateKey: getDateKey(date),
    isToday: false,
    dayLabel: formatDayLabel(date),
    timeLabel,
    status,
    statusLabel,
    home: toTeam(home.team),
    away: toTeam(away.team),
    homeScore: status === "pre" ? "" : (home.score ?? "").trim(),
    awayScore: status === "pre" ? "" : (away.score ?? "").trim(),
    venue,
    referee: findReferee(competition.officials ?? event.officials),
  };
}

function trackedLeagueForLabel(label: string) {
  const value = label.trim();
  if (!value) return null;

  const tracked = TRACKED_LEAGUES.find((league) =>
    league.aliases.test(value),
  );

  if (!tracked) return null;

  return {
    id: tracked.id,
    name: tracked.name,
    priority: tracked.priority,
  } satisfies LeagueConfig;
}

/**
 * El endpoint "all" trae todos los partidos de fútbol del día en una sola
 * consulta. Es la vía principal para evitar ráfagas de requests que ESPN
 * bloquea con 403.
 */
async function fetchAllScoreboard(
  dateKey: string,
): Promise<AgendaMatch[] | null> {
  const endpoint = new URL(
    "https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard",
  );
  endpoint.searchParams.set("dates", dateKey.replace(/-/g, ""));

  try {
    const response = await fetch(endpoint, {
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: BROWSER_HEADERS,
    });

    if (!response.ok) return null;

    const payload = (await response.json().catch(() => null)) as
      | EspnScoreboard
      | null;

    if (!payload || !Array.isArray(payload.events)) return null;

    return payload.events
      .map((event) => {
        const label =
          event.competitions?.[0]?.altGameNote?.trim() || "";
        const league = trackedLeagueForLabel(label);
        return league ? parseEvent(event, league) : null;
      })
      .filter((match): match is AgendaMatch => match !== null);
  } catch {
    return null;
  }
}

async function fetchLeague(
  league: LeagueConfig,
  dateKey?: string,
): Promise<AgendaMatch[] | null> {
  const endpoint = new URL(
    `https://site.api.espn.com/apis/site/v2/sports/soccer/${league.id}/scoreboard`,
  );

  if (dateKey) endpoint.searchParams.set("dates", dateKey.replace(/-/g, ""));

  try {
    const response = await fetch(endpoint, {
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: BROWSER_HEADERS,
    });

    if (!response.ok) return null;

    const payload = (await response.json().catch(() => null)) as
      | EspnScoreboard
      | null;

    if (!payload || !Array.isArray(payload.events)) return null;

    return payload.events
      .map((event) => parseEvent(event, league))
      .filter((match): match is AgendaMatch => match !== null);
  } catch {
    return null;
  }
}

function sortMatches(matches: AgendaMatch[], todayKey: string) {
  return [...matches].sort((a, b) => {
    const aToday = a.dateKey === todayKey;
    const bToday = b.dateKey === todayKey;

    // Los partidos de hoy se ordenan por jerarquía editorial: primero el
    // fútbol argentino y después las competencias internacionales top. Entre
    // partidos de la misma jerarquía, manda el horario.
    if (aToday && bToday) {
      if (b.priority !== a.priority) return b.priority - a.priority;
      return a.date.localeCompare(b.date);
    }

    if (a.dateKey !== b.dateKey) return a.dateKey.localeCompare(b.dateKey);

    return (
      a.date.localeCompare(b.date) ||
      b.priority - a.priority ||
      a.home.name.localeCompare(b.home.name)
    );
  });
}

function selectMatches(matches: AgendaMatch[], todayKey: string) {
  const today = matches.filter((match) => match.isToday);
  const upcoming = matches.filter((match) => !match.isToday);
  const upcomingArgentine = upcoming.filter((match) => match.priority >= 94);
  const upcomingRest = upcoming.filter((match) => match.priority < 94);
  const hasArgentineToday = today.some((match) => match.priority >= 94);
  const selected: AgendaMatch[] = [];
  const perLeague = new Map<string, number>();

  function add(match: AgendaMatch, cap: number) {
    if (selected.length >= MAX_MATCHES) return false;
    if (selected.some((item) => item.id === match.id)) return false;

    const count = perLeague.get(match.league) ?? 0;
    if (count >= cap) return false;

    selected.push(match);
    perLeague.set(match.league, count + 1);
    return true;
  }

  // Si hoy hay fútbol argentino, manda la jornada local. Si no, dejamos lugar
  // para los próximos partidos argentinos antes de completar con el resto.
  const todayLimit = hasArgentineToday ? MAX_MATCHES : MAX_MATCHES - 2;

  for (const match of today) {
    if (selected.length >= todayLimit) break;
    add(match, 3);
  }

  if (!hasArgentineToday) {
    for (const match of upcomingArgentine) add(match, 2);
  }

  // Completamos hasta 8 con el resto de la jornada y, si hace falta, con los
  // próximos encuentros. Nunca inventamos partidos.
  for (const match of today) {
    if (selected.length >= MAX_MATCHES) break;
    add(match, 4);
  }

  for (const match of [...upcomingArgentine, ...upcomingRest]) {
    if (selected.length >= MAX_MATCHES) break;
    add(match, 4);
  }

  return sortMatches(selected, todayKey);
}

async function readBackupAgenda() {
  try {
    const raw = await fs.readFile(AGENDA_BACKUP_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<SportsAgenda> | null;
    if (!parsed || !Array.isArray(parsed.matches)) return null;

    return parsed as SportsAgenda;
  } catch {
    return null;
  }
}

async function writeBackupAgenda(agenda: SportsAgenda) {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(
      AGENDA_BACKUP_FILE,
      `${JSON.stringify(agenda, null, 2)}\n`,
      "utf8",
    );
  } catch (error) {
    console.warn(
      "[agenda] No se pudo guardar el respaldo local.",
      error instanceof Error ? error.message : error,
    );
  }
}

async function buildAgenda(): Promise<SportsAgenda> {
  const now = new Date();
  const todayKey = getDateKey(now);
  const todayLabel = formatTodayLabel(now);
  const byId = new Map<string, AgendaMatch>();
  let espnResponded = false;

  function addMatches(matches: AgendaMatch[] | null) {
    if (matches === null) return;
    espnResponded = true;

    for (const match of matches) {
      if (match.dateKey < todayKey) continue;
      match.isToday = match.dateKey === todayKey;
      if (!byId.has(match.id)) byId.set(match.id, match);
    }
  }

  // 1) Todos los partidos de hoy en una sola consulta.
  addMatches(await fetchAllScoreboard(todayKey));

  // 2) Próximos partidos argentinos, para priorizar la agenda local cuando
  // hoy no hay actividad. Se consultan de a uno y con una pausa breve.
  for (const league of ARGENTINE_LEAGUES) {
    addMatches(await fetchLeague(league));
    await delay(REQUEST_SPACING_MS);
  }

  // 3) Si todavía no llegamos al mínimo, completamos con las ligas top.
  if (byId.size < MIN_MATCHES) {
    for (const league of TOP_INTERNATIONAL_LEAGUES) {
      if (byId.size >= MIN_MATCHES) break;

      addMatches(await fetchLeague(league));
      await delay(REQUEST_SPACING_MS);
    }
  }

  // 4) Último recurso: si el endpoint agregado falló, probamos hoy liga por
  // liga con la misma estrategia espaciada.
  if (!espnResponded) {
    for (const league of TOP_INTERNATIONAL_LEAGUES) {
      addMatches(await fetchLeague(league, todayKey));
      await delay(REQUEST_SPACING_MS);

      if (byId.size >= MIN_MATCHES) break;
    }
  }

  const sorted = sortMatches([...byId.values()], todayKey);
  const matches = selectMatches(sorted, todayKey).map((match) => ({
    ...match,
    isToday: match.dateKey === todayKey,
  }));

  return {
    generatedAt: now.toISOString(),
    todayKey,
    todayLabel,
    matches,
    source: "espn",
  };
}

export async function getSportsAgenda(): Promise<SportsAgenda> {
  const now = Date.now();
  const todayKey = getDateKey(new Date());

  if (
    memoryCache &&
    memoryCache.todayKey === todayKey &&
    memoryCache.expiresAt > now
  ) {
    return memoryCache.agenda;
  }

  try {
    const agenda = await buildAgenda();

    if (agenda.matches.length > 0) {
      memoryCache = {
        todayKey,
        expiresAt: now + CACHE_TTL_MS,
        agenda,
      };
      await writeBackupAgenda(agenda);
      return agenda;
    }
  } catch (error) {
    console.warn(
      "[agenda] No se pudo consultar ESPN.",
      error instanceof Error ? error.message : error,
    );
  }

  const backup = await readBackupAgenda();

  if (backup) {
    const matches = sortMatches(
      backup.matches
        .filter((match) => match.dateKey >= todayKey)
        .map((match) => ({ ...match, isToday: match.dateKey === todayKey })),
      todayKey,
    ).slice(0, MAX_MATCHES);

    if (matches.length > 0) {
      return {
        ...backup,
        todayKey,
        todayLabel: formatTodayLabel(),
        matches,
        source: "backup",
      };
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    todayKey,
    todayLabel: formatTodayLabel(),
    matches: [],
    source: "backup",
  };
}
