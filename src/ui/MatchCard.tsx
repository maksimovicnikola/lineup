import type { ReactNode } from "react";

/**
 * Reflektor MatchCard. Order is fixed: round, teams, day and time, court, opponent status,
 * deadline. Actions go below the card, not inside it.
 */
export function MatchCard({
  label,
  teams,
  day,
  time,
  court,
  status,
  deadline,
}: {
  label: ReactNode;
  teams: string;
  day: string;
  time: string;
  court: string | null;
  status: ReactNode;
  deadline?: ReactNode;
}) {
  return (
    <section className="lu-stack" aria-label="Sledeći meč">
      <p className="rf-match__label">{label}</p>
      <h1 className="rf-match__teams">{teams}</h1>
      <div className="rf-match">
        <div className="rf-match__when">
          <div>
            <div className="rf-match__day">{day}</div>
            <div className="rf-match__time">{time}</div>
          </div>
          {court && <span className="rf-match__court">{court}</span>}
        </div>
        <div className="rf-match__rule" />
        <div className="rf-match__status">{status}</div>
        {deadline && <div className="rf-match__deadline">{deadline}</div>}
      </div>
    </section>
  );
}

export function StatusDot({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return (
    <span className="lu-row">
      {!muted && <span className="rf-badge__dot" aria-hidden />}
      <span>{children}</span>
    </span>
  );
}
