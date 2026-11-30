import type { Metadata } from "next";
import { Suspense } from "react";
import { listLeagues, type LeagueStatus } from "@/application/leagues";
import { today } from "@/application/rounds";
import { addDays, isoWeekday, mondayOf } from "@/domain/time/calendar";
import { requireManager } from "@/server/deps";
import { ButtonLink } from "@/ui/Button";
import { FormDialog } from "@/ui/FormDialog";
import { PageHeader, SelectField, StatusBadge, TextField, type BadgeKind } from "@/ui/primitives";
import { createLeagueAction } from "../actions";

export const metadata: Metadata = { title: "Lige · LineUp" };

const BADGE: Record<LeagueStatus, BadgeKind> = {
  action: "decide",
  late: "late",
  waiting: "wait",
  confirmed: "ok",
  not_sent: "wait",
  not_started: "wait",
};

async function Leagues() {
  const { deps, venueId } = await requireManager();
  const { summary, leagues } = await listLeagues(deps, venueId);
  const date = today(deps);
  const nextMonday = isoWeekday(date) === 1 ? date : addDays(mondayOf(date), 7);

  return (
    <>
      <PageHeader
        eyebrow={summary}
        title="Lige"
        actions={
          <FormDialog
            label="Nova liga"
            title="Nova liga"
            submitLabel="Napravi ligu"
            action={createLeagueAction}
          >
            <TextField label="Naziv lige" name="name" placeholder="Liga E" required />
            <SelectField label="Broj krugova" name="legs" defaultValue="1">
              <option value="1">Jedan krug</option>
              <option value="2">Dva kruga</option>
            </SelectField>
            <TextField
              label="Prvo kolo počinje"
              name="startDate"
              type="date"
              defaultValue={nextMonday}
              help="Ponedeljak nedelje prvog kola."
              required
            />
          </FormDialog>
        }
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

export default function LeaguesPage() {
  return (
    <Suspense fallback={<div className="lu-skeleton" aria-label="Učitavanje liga" />}>
      <Leagues />
    </Suspense>
  );
}
