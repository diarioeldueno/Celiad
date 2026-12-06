import { connection } from "next/server";
import { AgendaAutoRefresh } from "@/components/agenda-auto-refresh";
import { AgendaTeamLogo } from "@/components/agenda-team-logo";
import { formatArticleDate } from "@/lib/format";
import { getSportsAgenda, type AgendaMatch } from "@/lib/sports-agenda";

function MatchRow({ match }: { match: AgendaMatch }) {
  const hasScore = match.status !== "pre" && match.homeScore !== "";
  const timeLabel =
    match.status === "pre" ? `${match.timeLabel} hs` : match.statusLabel;

  return (
    <li className="px-4 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="block text-[9px] font-bold uppercase leading-snug tracking-[0.12em] text-brand">
            {match.league}
          </span>
          {match.women && (
            <span className="mt-0.5 inline-flex border border-brand/25 bg-brand/5 px-1 py-px text-[8px] font-bold uppercase tracking-[0.12em] text-brand">
              Fútbol Femenino
            </span>
          )}
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1 text-[10px] font-bold uppercase tracking-[0.08em] ${
            match.status === "in" ? "text-brand" : "text-zinc-500"
          }`}
        >
          {match.status === "in" && (
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand"
            />
          )}
          {!match.isToday && (
            <span className="mr-1 font-semibold text-zinc-400">
              {match.dayLabel} ·
            </span>
          )}
          {timeLabel}
        </span>
      </div>

      <div className="mt-2 space-y-1.5">
        {[
          { team: match.home, score: match.homeScore },
          { team: match.away, score: match.awayScore },
        ].map(({ team, score }) => (
          <div key={`${match.id}-${team.name}`} className="flex items-center gap-2">
            <AgendaTeamLogo
              logo={team.logo}
              name={team.name}
              initials={team.initials}
              size="sm"
            />
            <span className="min-w-0 flex-1 truncate text-xs font-semibold leading-tight text-ink">
              {team.shortName}
            </span>
            {hasScore && (
              <span className="w-5 shrink-0 text-right font-serif text-sm font-bold tabular-nums leading-none text-navy">
                {score}
              </span>
            )}
          </div>
        ))}
      </div>
    </li>
  );
}

export async function QuienJuegaHoy() {
  // La agenda depende de la fecha y de ESPN: se resuelve en cada request.
  await connection();

  const agenda = await getSportsAgenda();
  const live = agenda.matches.some((match) => match.status === "in");

  return (
    <section
      aria-labelledby="quien-juega-hoy"
      className="border-t-4 border-navy bg-white shadow-[0_1px_2px_rgba(26,26,26,0.06)]"
    >
      <AgendaAutoRefresh live={live} />
      <div className="flex items-start justify-between gap-3 border-b border-rule px-5 py-3.5">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-brand">
            Agenda deportiva
          </p>
          <h2
            id="quien-juega-hoy"
            className="mt-0.5 font-serif text-xl font-bold tracking-tight text-ink"
          >
            Quién juega hoy
          </h2>
        </div>
        {agenda.matches.length > 0 && (
          <span className="mt-0.5 inline-flex shrink-0 border border-rule px-1.5 py-0.5 text-[9px] font-bold tabular-nums text-zinc-500">
            {agenda.matches.length}
          </span>
        )}
      </div>

      <p className="border-b border-rule bg-paper px-5 py-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-500">
        {agenda.todayLabel}
      </p>

      {agenda.matches.length > 0 ? (
        <ol className="divide-y divide-rule/70">
          {agenda.matches.map((match) => (
            <MatchRow key={match.id} match={match} />
          ))}
        </ol>
      ) : (
        <p className="px-5 py-5 text-sm leading-relaxed text-zinc-600">
          No hay partidos relevantes programados para hoy ni en los próximos
          días con la información disponible.
        </p>
      )}

      <div className="border-t border-rule px-5 py-2.5 text-[9px] leading-relaxed text-zinc-400">
        Datos de ESPN · Horarios de Argentina
        {agenda.source === "backup"
          ? " · Última agenda guardada"
          : ` · Actualizado el ${formatArticleDate(agenda.generatedAt)}`}
      </div>
    </section>
  );
}
