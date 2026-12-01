import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getOverview, type OverviewAction } from "@/application/overview";
import type { DisputeRow } from "@/application/results";
import { requireManager } from "@/server/auth";
import { ActionButton } from "@/ui/ActionButton";
import { ButtonLink } from "@/ui/Button";
import { ChannelAction } from "@/ui/ChannelButton";
import { Kpi, List, ListItem, PageHeader, StatusBadge, type BadgeKind } from "@/ui/primitives";
import { ScoreForm } from "@/ui/ScoreForm";
import {
  confirmForTeamsAction,
  forwardProposalAction,
  markDepositUsedAction,
  remindAllAction,
  remindTeamAction,
} from "../_actions/overview";
import { setResultAction } from "../_actions/results";
import { postponeAction } from "../_actions/round";

export const metadata: Metadata = { title: "Pregled · LineUp" };

const BADGE: Record<OverviewAction["kind"], BadgeKind> = {
  needs_decision: "decide",
  new_slot_proposal: "decide",
  late_cancellation: "late",
  overdue: "late",
};

function ActionCard({ item, channelLabel }: { item: OverviewAction; channelLabel: string }) {
  const kolo = `/kolo?liga=${item.leagueId}&kolo=${item.roundNumber}&mec=${item.matchId}`;
  return (
    <article className="lu-card">
      <div>
        <StatusBadge kind={BADGE[item.kind]}>{item.title}</StatusBadge>
      </div>
      <h3 className="lu-section-title">{item.matchLabel}</h3>
      <p>{item.text}</p>
      <div className="lu-actions">
        {item.kind === "new_slot_proposal" && (
          <>
            <ChannelAction
              action={forwardProposalAction.bind(null, item.matchId)}
              label={`Javi ekipi ${item.notifyTeamName} na ${channelLabel}`}
            />
            <ButtonLink href={kolo} variant="secondary">
              Detalji
            </ButtonLink>
          </>
        )}
        {item.kind === "late_cancellation" && (
          <>
            <ButtonLink href={kolo} variant="strong">
              Popuni termin
            </ButtonLink>
            <ActionButton
              action={markDepositUsedAction.bind(null, item.matchId)}
              variant="secondary"
            >
              Označi depozit iskorišćen
            </ActionButton>
          </>
        )}
        {item.kind === "needs_decision" && (
          <>
            <ButtonLink href={kolo} variant="strong">
              Postavi termin ručno
            </ButtonLink>
            <ActionButton action={postponeAction.bind(null, item.matchId)} variant="secondary">
              Prebaci u sledeće kolo
            </ActionButton>
          </>
        )}
        {item.kind === "overdue" && (
          <>
            <ActionButton action={confirmForTeamsAction.bind(null, item.matchId)} variant="strong">
              {item.confirmLabel}
            </ActionButton>
            <ButtonLink href={kolo} variant="secondary">
              Postavi drugi termin
            </ButtonLink>
            <ActionButton action={postponeAction.bind(null, item.matchId)} variant="secondary">
              Prebaci u sledeće kolo
            </ActionButton>
          </>
        )}
      </div>
    </article>
  );
}

function DisputeCard({ item }: { item: DisputeRow }) {
  return (
    <article className="lu-card">
      <div>
        <StatusBadge kind="decide">Sporan rezultat · {item.leagueName}</StatusBadge>
      </div>
      <h3 className="lu-section-title">{item.matchLabel}</h3>
      <p>{item.text}</p>
      <ScoreForm
        action={setResultAction.bind(null, item.matchId)}
        homeName={item.homeName}
        awayName={item.awayName}
        initial={item.score}
        submitLabel="Upiši konačan rezultat"
      />
    </article>
  );
}

export default async function OverviewPage() {
  const { deps, venueId } = await requireManager();
  const overview = await getOverview(deps, venueId);
  if (!overview.setupCompleted) redirect("/postavka");
  const channel = overview.channelLabel;

  return (
    <>
      <PageHeader eyebrow={overview.dateLabel} title={overview.roundLabel} />
      <section className="lu-kpis" aria-label="Stanje kola">
        <Kpi value={overview.kpis.confirmed} label="potvrđenih mečeva" />
        <Kpi value={overview.kpis.waiting} label="čeka potvrdu" />
        <Kpi
          value={overview.kpis.action}
          label="traži vašu akciju"
          strong={overview.kpis.action > 0}
        />
        <Kpi value={overview.kpis.total} label="mečeva ukupno" />
      </section>
      {overview.kpis.total === 0 && (
        <div className="lu-card lu-card--dashed">
          <p>
            Ove nedelje nema poslatih mečeva. Pripremite kolo, proverite predlog rasporeda i
            pošaljite ga kapitenima.
          </p>
          <div>
            <ButtonLink href="/kolo" variant="strong">
              Otvori Kolo
            </ButtonLink>
          </div>
        </div>
      )}
      <div className="lu-columns">
        <section className="lu-stack" aria-labelledby="akcije">
          <h2 id="akcije" className="lu-section-title">
            Traži vašu akciju
          </h2>
          {overview.actions.length === 0 && overview.disputes.length === 0 && (
            <p className="lu-card lu-card--muted">Nema otvorenih odluka. Sve teče po planu.</p>
          )}
          {overview.actions.map((item) => (
            <ActionCard key={`${item.kind}-${item.matchId}`} item={item} channelLabel={channel} />
          ))}
          {overview.disputes.map((item) => (
            <DisputeCard key={`result-${item.matchId}`} item={item} />
          ))}
        </section>
        <section className="lu-stack" aria-labelledby="ceka">
          <div className="lu-spread">
            <h2 id="ceka" className="lu-section-title">
              Čeka potvrdu{overview.deadlineLabel ? ` · ${overview.deadlineLabel}` : ""}
            </h2>
            {overview.waiting.length > 0 && (
              <ChannelAction
                action={remindAllAction}
                label="Podseti sve"
                variant={overview.reminderDue ? "strong" : "secondary"}
              />
            )}
          </div>
          {overview.waiting.length === 0 ? (
            <p className="lu-card lu-card--muted">Nijedna ekipa ne kasni sa potvrdom.</p>
          ) : (
            <List label="Ekipe koje još nisu potvrdile">
              {overview.waiting.map((row) => (
                <ListItem
                  key={`${row.matchId}-${row.teamId}`}
                  title={row.teamName}
                  meta={row.detail}
                  action={
                    <ChannelAction
                      variant="item"
                      action={remindTeamAction.bind(null, row.matchId, row.teamId)}
                      label={`Podseti na ${channel}`}
                    />
                  }
                />
              ))}
            </List>
          )}
        </section>
      </div>
      {overview.searching.length > 0 && (
        <section className="lu-stack" aria-labelledby="igrac">
          <h2 id="igrac" className="lu-section-title">
            Traži se igrač
          </h2>
          <List label="Ekipe koje traže slobodnog igrača">
            {overview.searching.map((row) => (
              <ListItem
                key={`${row.matchId}-${row.teamId}`}
                title={row.title}
                meta={`${row.detail} · pisali: ${row.contacted.join(", ")}`}
                action={
                  <ButtonLink href="/igraci" variant="item">
                    Slobodni igrači
                  </ButtonLink>
                }
              />
            ))}
          </List>
        </section>
      )}
    </>
  );
}
