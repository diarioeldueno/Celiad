import { connection } from "next/server";
import { AgendaTeamLogo } from "@/components/agenda-team-logo";
import { formatArticleDate } from "@/lib/format";
import { getSportsAgenda, type AgendaMatch } from "@/lib/sports-agenda";

function MatchCard({ match }: { match: AgendaMatch }) {
  const hasScore = match.status !== "pre" && match.homeScore !== "";

  return (
    <article className="border border-rule bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-paper px-3 py-2">
        <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-brand">
          {match.league}
        </span>
        <span className="flex items-center gap-2">
          {!match.isToday && (
            <span className="border border-rule bg-white px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-zinc-500">
              {match.dayLabel}
            </span>
          )}
          <span
            className={`text-[10px] font-bold uppercase tracking-[0.1em] ${
              match.status === "in" ? "text-brand" : "text-zinc-600"
            }`}
          >
            {match.status === "pre" ? `${match.timeLabel} hs` : match.statusLabel}
          </span>
        </span>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-4">
        <div className="flex min-w-0 flex-col items-center gap-1.5 text-center">
          <AgendaTeamLogo
            logo={match.home.logo}
            name={match.home.name}
            initials={match.home.initials}
          />
          <span className="w-full truncate text-xs font-semibold leading-tight text-ink">
            {match.home.shortName}
          </span>
        </div>

        <div className="flex min-w-10 flex-col items-center justify-center">
          {hasScore ? (
            <span className="font-serif text-xl font-bold leading-none text-navy">
              {match.homeScore} - {match.awayScore}
            </span>
          ) : (
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400">
              vs
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-col items-center gap-1.5 text-center">
          <AgendaTeamLogo
            logo={match.away.logo}
            name={match.away.name}
            initials={match.away.initials}
          />
          <span className="w-full truncate text-xs font-semibold leading-tight text-ink">
            {match.away.shortName}
          </span>
        </div>
      </div>

      <div className="space-y-1 border-t border-rule px-3 py-2 text-[10px] leading-relaxed text-zinc-500">
        <p className="line-clamp-1">
          <span className="font-bold uppercase tracking-[0.1em] text-zinc-400">
            Estadio:
          </span>{" "}
          {match.venue}
        </p>
        <p className="line-clamp-1">
          <span className="font-bold uppercase tracking-[0.1em] text-zinc-400">
            Árbitro:
          </span>{" "}
          {match.referee}
        </p>
      </div>
    </article>
  );
}

export async function QuienJuegaHoy() {
  // La agenda depende de la fecha y de ESPN: se resuelve en cada request.
  await connection();

  const agenda = await getSportsAgenda();

  return (
    <section
      aria-labelledby="quien-juega-hoy"
      className="mx-auto w-full max-w-7xl px-4 pt-10 sm:px-6 lg:px-8"
    >
      <div className="border-t-2 border-ink pt-5">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-4">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-brand">
              Agenda deportiva
            </p>
            <h2
              id="quien-juega-hoy"
              className="mt-1 font-serif text-3xl font-bold tracking-tight text-ink sm:text-4xl"
            >
              Quién juega hoy
            </h2>
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold text-ink">
              {agenda.todayLabel}
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">
              Horarios de Argentina · Hoy y próximos partidos
            </p>
          </div>
        </div>

        {agenda.matches.length > 0 ? (
          <>
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              {agenda.matches.map((match) => (
                <MatchCard key={match.id} match={match} />
              ))}
            </div>
            <p className="mt-3 text-[10px] leading-relaxed text-zinc-500">
              Datos de ESPN. {agenda.source === "backup" ? "Última agenda guardada" : `Actualizado el ${formatArticleDate(agenda.generatedAt)}`}.
            </p>
          </>
        ) : (
          <p className="mt-5 border border-rule bg-white px-4 py-5 text-sm leading-relaxed text-zinc-600">
            No hay partidos programados para hoy ni en los próximos días con la
            información disponible. Volvé a consultar más tarde.
          </p>
        )}
      </div>
    </section>
  );
}
