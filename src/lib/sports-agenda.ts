import { promises as fs } from "node:fs";
import path from "node:path";
import { AR_TIME_ZONE, getDateKey, getInitials } from "./format";

const DATA_DIR = path.join(process.cwd(), "data");
const AGENDA_BACKUP_FILE = path.join(DATA_DIR, "agenda-cache.json");
/** La agenda sin partidos en vivo se refresca cada 5 minutos. */
const CACHE_TTL_MS = 5 * 60 * 1000;
/** Con partidos en vivo, el minuto tiene que estar fresco. */
const LIVE_CACHE_TTL_MS = 45 * 1000;
const REQUEST_TIMEOUT_MS = 12_000;
const REQUEST_SPACING_MS = 350;
const MAX_MATCHES = 8;
const MIN_MATCHES = 6;

/** Reconoce competiciones femeninas aunque la liga no esté en la lista. */
const WOMEN_PATTERN =
  /women|femenin|femenina|femenino|\bwsl\b|\bnwsl\b|liga f\b|frauen|premi[eè]re ligue|shebelieves/i;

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
  /** Solo se muestra si juega la Selección Argentina. */
  argentinaOnly?: boolean;
  /** Solo se muestra en instancias decisivas (finales, playoffs, reducido). */
  decisiveOnly?: boolean;
  /** Competición de fútbol femenino: se etiqueta de forma explícita. */
  women?: boolean;
};

type TrackedLeague = LeagueConfig & {
  aliases: RegExp;
};

const DECISIVE_PATTERN =
  /final|semifinal|cuartos|octavos|playoff|play-off|reducido|knockout|round of|quarter|semi-?final|definition|definici[oó]n/i;

const BIG_TEAM_PATTERN =
  /boca|river|racing|independiente|san lorenzo|v[eé]lez|estudiantes|hurac[aá]n|lan[uú]s|rosario central|newell|talleres|belgrano|real madrid|barcelona|atl[eé]tico de madrid|sevilla|valencia|athletic|real sociedad|betis|villareal|manchester|liverpool|arsenal|chelsea|tottenham|newcastle|aston villa|paris saint-germain|psg/i;

/**
 * Competencias que el diario sigue. El nombre es el que se muestra en la
 * agenda y `aliases` reconoce las variantes que devuelve ESPN en altGameNote.
 * Dejamos afuera las ligas secundarias y los torneos juveniles para que el
 * sidebar muestre solo partidos con peso editorial.
 */
const TRACKED_LEAGUES: TrackedLeague[] = [
  // Fútbol femenino. Va primero para que una competición femenina no se
  // confunda con la masculina del mismo país.
  {
    id: "eng.w.1",
    name: "Women's Super League",
    priority: 84,
    aliases: /women'?s super league|barclays women|^wsl$/i,
    women: true,
  },
  {
    id: "esp.w.1",
    name: "Liga F",
    priority: 82,
    aliases: /liga f\b|spanish liga f|women'?s iberdrola/i,
    women: true,
  },
  {
    id: "uefa.uwcl",
    name: "Champions League Femenina",
    priority: 86,
    aliases: /uefa women'?s champions|women'?s champions league/i,
    women: true,
  },
  {
    id: "arg.w.1",
    name: "Primera División Femenina",
    priority: 85,
    aliases:
      /argentine women|primera divisi[oó]n femenina argentina|f[uú]tbol femenino argentino|torneo femenino/i,
    women: true,
  },
  {
    id: "bra.w.1",
    name: "Brasileirão Femenino",
    priority: 74,
    aliases: /brasileir[aã]o feminino|brazilian women|s[eé]rie a1 feminino/i,
    women: true,
  },
  {
    id: "ger.w.1",
    name: "Bundesliga Femenina",
    priority: 76,
    aliases: /frauen-?bundesliga|women'?s bundesliga/i,
    women: true,
  },
  {
    id: "ita.w.1",
    name: "Serie A Femenina",
    priority: 74,
    aliases: /serie a women|women'?s serie a|serie a femminile/i,
    women: true,
  },
  {
    id: "fra.w.1",
    name: "Première Ligue",
    priority: 74,
    aliases: /premi[eè]re ligue|division 1 f[eé]minine|french women/i,
    women: true,
  },
  {
    id: "usa.nwsl",
    name: "NWSL",
    priority: 72,
    aliases: /national women'?s soccer league|^nwsl$/i,
    women: true,
  },
  {
    id: "conmebol.libertadores.women",
    name: "Libertadores Femenina",
    priority: 80,
    aliases: /libertadores femenina|women'?s libertadores/i,
    women: true,
  },

  // Fútbol argentino.
  {
    id: "arg.1",
    name: "Liga Profesional",
    priority: 100,
    aliases:
      /argentine lpf|argentine liga profesional|liga profesional argentina|^liga profesional$|^lpf$|torneo betano|lpf argentina/i,
  },
  {
    id: "arg.2",
    name: "Primera Nacional",
    priority: 72,
    aliases: /primera nacional|primera b nacional/i,
  },
  {
    id: "arg.copa",
    name: "Copa Argentina",
    priority: 96,
    aliases: /copa argentina/i,
  },
  {
    id: "arg.supercopa",
    name: "Supercopa Argentina",
    priority: 95,
    aliases: /supercopa argentina|supercopa de argentina/i,
  },

  // Copas continentales.
  {
    id: "conmebol.libertadores",
    name: "Copa Libertadores",
    priority: 94,
    aliases: /libertadores/i,
  },
  {
    id: "conmebol.sudamericana",
    name: "Copa Sudamericana",
    priority: 91,
    aliases: /sudamericana/i,
    decisiveOnly: true,
  },
  {
    id: "uefa.champions",
    name: "Champions League",
    priority: 88,
    aliases: /uefa champions league|uefa champions/i,
  },
  {
    id: "uefa.europa",
    name: "Europa League",
    priority: 80,
    aliases: /uefa europa league|europa league/i,
  },
  {
    id: "uefa.conference",
    name: "Conference League",
    priority: 74,
    aliases: /uefa conference league|conference league/i,
  },

  // Ligas europeas y americanas de primera línea.
  {
    id: "eng.1",
    name: "Premier League",
    priority: 82,
    aliases: /english premier league|english premier|^premier league$/i,
  },
  {
    id: "esp.1",
    name: "La Liga",
    priority: 80,
    aliases: /spanish laliga|spanish la liga|spanish primera|^laliga$|^la liga$/i,
  },
  {
    id: "ita.1",
    name: "Serie A",
    priority: 78,
    aliases: /italian serie a|^serie a$|serie a tim/i,
  },
  {
    id: "ger.1",
    name: "Bundesliga",
    priority: 77,
    aliases: /german bundesliga|^bundesliga$|1\. bundesliga/i,
  },
  {
    id: "fra.1",
    name: "Ligue 1",
    priority: 76,
    aliases: /french ligue 1|^ligue 1$|ligue 1 mcdonald/i,
  },
  {
    id: "mex.1",
    name: "Liga MX",
    priority: 75,
    aliases: /mexican liga mx|^liga mx$|liga bbva mx/i,
  },
  {
    id: "bra.1",
    name: "Brasileirão",
    priority: 74,
    aliases: /brazilian serie a|brasileir[aã]o s[eé]rie a|^brasileir[aã]o$/i,
  },
  {
    id: "por.1",
    name: "Primeira Liga",
    priority: 72,
    aliases: /portuguese primeira liga|primeira liga|liga portugal/i,
  },
  {
    id: "ned.1",
    name: "Eredivisie",
    priority: 70,
    aliases: /dutch eredivisie|eredivisie/i,
  },
  {
    id: "usa.1",
    name: "MLS",
    priority: 68,
    aliases: /major league soccer|^mls$|mls regular season/i,
  },

  // Selección argentina y torneos de selecciones.
  {
    id: "fifa.worldq.conmebol",
    name: "Eliminatorias",
    priority: 98,
    aliases: /conmebol.*qualif|world cup qualif|eliminatorias/i,
    argentinaOnly: true,
  },
  {
    id: "copa.america",
    name: "Copa América",
    priority: 97,
    aliases: /copa am[eé]rica/i,
    argentinaOnly: true,
  },
  {
    id: "fifa.world",
    name: "Mundial",
    priority: 98,
    aliases: /fifa world cup(?!.*u-?17)/i,
    argentinaOnly: true,
  },
  {
    id: "fifa.friendly",
    name: "Amistoso internacional",
    priority: 90,
    aliases: /international friendly/i,
    argentinaOnly: true,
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
    league.id === "mex.1" ||
    league.id === "bra.1" ||
    league.id === "conmebol.libertadores" ||
    league.id === "conmebol.sudamericana" ||
    league.id === "uefa.champions" ||
    league.id === "uefa.europa" ||
    league.id === "eng.w.1" ||
    league.id === "esp.w.1" ||
    league.id === "uefa.uwcl",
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
  women: boolean;
  date: string;
  dateKey: string;
  isToday: boolean;
  dayLabel: string;
  timeLabel: string;
  status: "pre" | "in" | "post";
  statusLabel: string;
  /** Reloj exacto que publica ESPN, por ejemplo 45' o 90'+6'. */
  liveMinute: string;
  /** Valor crudo de ESPN para depuración y por si cambia el formato. */
  displayClock: string;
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
  season?: {
    slug?: string;
  };
  competitions?: {
    altGameNote?: string;
    notes?: { headline?: string }[];
    series?: { summary?: string };
    status?: {
      displayClock?: string;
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
  const displayClock = competition.status?.displayClock?.trim() ?? "";
  const shortDetail = competition.status?.type?.shortDetail?.trim() ?? "";
  const liveMinute =
    status === "in"
      ? displayClock ||
        (/^(?:ht|et)$/i.test(shortDetail) ? "Entretiempo" : shortDetail) ||
        "En juego"
      : "";
  const statusLabel =
    status === "in"
      ? liveMinute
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
    women: league.women === true,
    date,
    dateKey: getDateKey(date),
    isToday: false,
    dayLabel: formatDayLabel(date),
    timeLabel,
    status,
    statusLabel,
    liveMinute,
    displayClock,
    home: toTeam(home.team),
    away: toTeam(away.team),
    homeScore: status === "pre" ? "" : (home.score ?? "").trim(),
    awayScore: status === "pre" ? "" : (away.score ?? "").trim(),
    venue,
    referee: findReferee(competition.officials ?? event.officials),
  };
}

function eventSearchText(event: EspnEvent, label: string) {
  const competition = event.competitions?.[0];

  return [
    label,
    event.season?.slug ?? "",
    competition?.series?.summary ?? "",
    ...(competition?.notes ?? []).map((note) => note.headline ?? ""),
  ]
    .filter(Boolean)
    .join(" ");
}

function isArgentinaMatch(event: EspnEvent) {
  const teams = event.competitions?.[0]?.competitors ?? [];
  return teams.some((competitor) =>
    /argentina/i.test(competitor.team?.displayName ?? ""),
  );
}

function trackedLeagueForLabel(label: string, event: EspnEvent) {
  const value = label.trim();
  if (!value) return null;

  const tracked = TRACKED_LEAGUES.find((league) =>
    league.aliases.test(value),
  );

  if (!tracked) return null;

  if (tracked.argentinaOnly && !isArgentinaMatch(event)) return null;

  if (
    tracked.decisiveOnly &&
    !DECISIVE_PATTERN.test(eventSearchText(event, value))
  ) {
    return null;
  }

  return {
    id: tracked.id,
    name: tracked.name,
    priority: tracked.priority,
    women: tracked.women === true || WOMEN_PATTERN.test(value),
  } satisfies LeagueConfig;
}

/**
 * Pondera el atractivo editorial de cada partido. La jerarquía de la
 * competencia manda; los equipos grandes y los cruces directos suman para
 * resolver los empates y para que el sidebar no se llene de partidos menores.
 */
function matchWeight(match: AgendaMatch) {
  const bigTeams = [match.home.name, match.away.name].filter((team) =>
    BIG_TEAM_PATTERN.test(team),
  ).length;

  // Un partido en juego manda: el lector quiere ver el minuto y el resultado.
  return match.priority + bigTeams * 4 + (match.status === "in" ? 8 : 0);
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
        const league = trackedLeagueForLabel(label, event);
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
      .filter((event) => {
        if (league.argentinaOnly && !isArgentinaMatch(event)) return false;
        if (
          league.decisiveOnly &&
          !DECISIVE_PATTERN.test(
            eventSearchText(
              event,
              event.competitions?.[0]?.altGameNote?.trim() || "",
            ),
          )
        ) {
          return false;
        }
        return true;
      })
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
      const weight = matchWeight(b) - matchWeight(a);
      if (weight !== 0) return weight;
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
  const today = matches
    .filter((match) => match.isToday)
    .sort(
      (a, b) =>
        matchWeight(b) - matchWeight(a) || a.date.localeCompare(b.date),
    );
  const upcoming = matches
    .filter((match) => match.dateKey > todayKey)
    .sort(
      (a, b) =>
        a.dateKey.localeCompare(b.dateKey) ||
        matchWeight(b) - matchWeight(a) ||
        a.date.localeCompare(b.date),
    );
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

  // La jornada de hoy manda: se muestran al menos seis partidos si existen.
  // Primero con un tope por liga para no saturar el sidebar y, si todavía no
  // llegamos al mínimo, se amplía el tope antes de recurrir a los próximos.
  for (const match of today) {
    add(match, match.priority >= 90 ? 3 : 2);
  }

  if (selected.length < MIN_MATCHES) {
    for (const match of today) {
      add(match, 4);
      if (selected.length >= MIN_MATCHES) break;
    }
  }

  // Si hoy no hay suficientes partidos, completamos con la próxima jornada.
  if (selected.length < MIN_MATCHES) {
    for (const match of upcoming) {
      add(match, 2);
      if (selected.length >= MIN_MATCHES) break;
    }
  }

  if (selected.length < MIN_MATCHES) {
    for (const match of upcoming) {
      add(match, 4);
      if (selected.length >= MIN_MATCHES) break;
    }
  }

  return sortMatches(selected, todayKey).slice(0, MAX_MATCHES);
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
    if (byId.size >= MIN_MATCHES) break;
    addMatches(await fetchLeague(league));
    await delay(REQUEST_SPACING_MS);
  }

  // 3) Si todavía no llegamos al mínimo, completamos con las ligas top y las
  // competiciones femeninas más relevantes.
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
      const live = agenda.matches.some((match) => match.status === "in");
      memoryCache = {
        todayKey,
        expiresAt: now + (live ? LIVE_CACHE_TTL_MS : CACHE_TTL_MS),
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
