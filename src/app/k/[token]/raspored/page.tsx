import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { teamSchedule, type ScheduleEntry } from "@/application/captain";
import { withLink } from "@/app/_shared/link";
import { formatDateShort, formatDayMonthShort } from "@/domain/time/calendar";
import { StatusDot } from "@/ui/MatchCard";
import { BackLink } from "@/ui/primitives";

const STATUS: Partial<Record<ScheduleEntry["match"]["status"], string>> = {
  confirmed: "Meč je potvrđen",
  reschedule_proposed: "Predložen novi termin",
  needs_decision: "Menadžer bira termin",
  late_cancelled: "Meč je otkazan",
};

function Fixture({ entry, next, token }: { entry: ScheduleEntry; next?: boolean; token: string }) {
  const { match, toRate, result } = entry;
  const status =
    match.status === "pending"
      ? match.confirmed
        ? "Potvrdili ste, čeka se protivnik"
        : "Čeka se vaša potvrda"
      : STATUS[match.status];
  return (
    <li className={next ? "lu-fixture lu-fixture--next" : "lu-fixture"}>
      <div className="lu-spread lu-muted">
        <span>
          Kolo {match.roundNumber}
          {match.courtName && ` · ${match.courtName.toLowerCase()}`}
        </span>
        {match.slot && (
          <span>
            {formatDateShort(match.slot.date)}
            {next && ` · ${match.slot.time}`}
          </span>
        )}
      </div>
      <span className="lu-fixture__opponent">{match.opponentName}</span>
      {next && status && <StatusDot muted={match.status !== "confirmed"}>{status}</StatusDot>}
      {result && <span className="lu-strong">{result}</span>}
      {toRate && (
        <Link className="lu-rate-link" href={`/k/${token}/mec/${match.id}/ocena`}>
          Ocenite igrača {toRate.name}
          <ChevronRight size={20} aria-hidden />
        </Link>
      )}
    </li>
  );
}

export default async function SchedulePage({ params }: PageProps<"/k/[token]/raspored">) {
  const { token } = await params;
  return withLink(async (deps) => {
    const { team, league, upcoming, played, nextRound } = await teamSchedule(deps, token);
    return (
      <>
        <BackLink href={`/k/${token}`} />
        <p className="lu-muted">
          {team.name} · {league.name}
        </p>
        <h1 className="lu-display">Raspored ekipe</h1>
        <h2 className="lu-eyebrow">Predstoji</h2>
        <ul className="lu-stack lu-list">
          {upcoming.map((entry, index) => (
            <Fixture key={entry.match.id} entry={entry} next={index === 0} token={token} />
          ))}
          {nextRound && (
            <li className="lu-fixture">
              <div className="lu-spread lu-muted">
                <span>Kolo {nextRound.number}</span>
                <span>
                  {nextRound.expectedOn
                    ? `raspored stiže ${formatDayMonthShort(nextRound.expectedOn)}`
                    : "raspored stiže uskoro"}
                </span>
              </div>
            </li>
          )}
        </ul>
        {played.length > 0 && (
          <>
            <h2 className="lu-eyebrow">Odigrano</h2>
            <ul className="lu-stack lu-list">
              {played.map((entry) => (
                <Fixture key={entry.match.id} entry={entry} token={token} />
              ))}
            </ul>
          </>
        )}
      </>
    );
  });
}
