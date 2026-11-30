import type { Metadata } from "next";
import { listLeagues, type LeagueStatus } from "@/application/leagues";
import { requireManager } from "@/server/auth";
import { ButtonLink } from "@/ui/Button";
import { PageHeader, StatusBadge, type BadgeKind } from "@/ui/primitives";
import { NewLeagueDialog } from "../_components/NewLeagueDialog";

export const metadata: Metadata = { title: "Lige · LineUp" };

const BADGE: Record<LeagueStatus, BadgeKind> = {
  action: "decide",
  late: "late",
  waiting: "wait",
  confirmed: "ok",
  not_sent: "wait",
  not_started: "wait",
};

export default async function LeaguesPage() {
  const { deps, venueId } = await requireManager();
  const { summary, leagues, newLeagueStart } = await listLeagues(deps, venueId);

  return (
    <>
      <PageHeader
        eyebrow={summary}
        title="Lige"
        actions={<NewLeagueDialog start={newLeagueStart} />}
      />
      {leagues.length === 0 ? (
        <p className="lu-card lu-card--muted">
          Još nema liga. Napravite prvu ligu, pa dodajte ekipe na stranici Ekipe i kapiteni.
        </p>
      ) : (
        <div className="lu-columns">
          {leagues.map((league) => (
            <article key={league.id} className="lu-card">
              <div className="lu-card__head">
                <div>
                  <h2 className="lu-display">{league.name}</h2>
                  <p className="lu-muted">{league.teamsLabel}</p>
                </div>
                <StatusBadge kind={BADGE[league.status]}>{league.statusLabel}</StatusBadge>
              </div>
              <p>
                <span className="lu-score">{league.roundNumber}</span>{" "}
                <span className="lu-muted">od {league.totalRounds} kola</span>
              </p>
              <div
                className="lu-progress"
                role="progressbar"
                aria-label={`Kolo ${league.roundNumber} od ${league.totalRounds}`}
                aria-valuemin={0}
                aria-valuemax={league.totalRounds}
                aria-valuenow={league.roundNumber}
              >
                <span
                  style={{
                    width: `${league.totalRounds ? (100 * league.roundNumber) / league.totalRounds : 0}%`,
                  }}
                />
              </div>
              <p className="lu-muted">{league.detail}</p>
              <div className="lu-actions">
                {league.roundNumber >= 1 && (
                  <ButtonLink
                    href={`/kolo?liga=${league.id}&kolo=${league.roundNumber}`}
                    variant="strong"
                  >
                    Otvori kolo {league.roundNumber}
                  </ButtonLink>
                )}
                {league.openRound !== null && league.openRound !== league.roundNumber && (
                  <ButtonLink
                    href={`/kolo?liga=${league.id}&kolo=${league.openRound}`}
                    variant={league.roundNumber >= 1 ? "secondary" : "strong"}
                  >
                    Pripremi kolo {league.openRound}
                  </ButtonLink>
                )}
                <ButtonLink href={`/ekipe?liga=${league.id}`} variant="secondary">
                  Ekipe
                </ButtonLink>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
