import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { teamSchedule, type ScheduleEntry } from "@/application/captain";
import { formatDateShort, localDateOf } from "@/domain/time/calendar";
import { linkDeps } from "@/server/deps";
import { StatusDot } from "@/ui/MatchCard";
import { BackLink } from "@/ui/primitives";
import { Loading, withLink } from "@/app/_shared/link";

const STATUS: Partial<Record<ScheduleEntry["match"]["status"], string>> = {
  confirmed: "Meč je potvrđen",
  reschedule_proposed: "Predložen novi termin",
  needs_decision: "Menadžer bira termin",
  late_cancelled: "Meč je otkazan",
};

function Fixture({ entry, next, token }: { entry: ScheduleEntry; next?: boolean; token: string }) {
  const { match, toRate } = entry;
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
      {toRate && (
        <Link className="lu-rate-link" href={`/k/${token}/mec/${match.id}/ocena`}>
          Ocenite igrača {toRate.name}
          <ChevronRight size={20} aria-hidden />
        </Link>
      )}
    </li>
  );
}

async function Schedule({ params }: { params: PageProps<"/k/[token]/raspored">["params"] }) {
  const { token } = await params;
  const deps = await linkDeps();
  return withLink(async () => {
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
                  {Date.parse(nextRound.publishedBy) <= Date.now()
                    ? "raspored stiže uskoro"
                    : `raspored stiže ${formatDateShort(localDateOf(new Date(nextRound.publishedBy))).replace(/^\S+ /, "")}`}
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

export default function SchedulePage(props: PageProps<"/k/[token]/raspored">) {
  return (
    <Suspense fallback={<Loading />}>
      <Schedule params={props.params} />
    </Suspense>
  );
}
