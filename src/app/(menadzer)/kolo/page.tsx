import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { AvailabilityLock } from "@/application/availability";
import { openRoundBoard, type LeagueOption, type RoundBoard } from "@/application/rounds";
import { searchParam } from "@/app/_shared/params";
import { formatDeadline } from "@/domain/messaging/messages";
import { count, NOUN } from "@/domain/text/plural";
import { formatDateSpan } from "@/domain/time/calendar";
import { requireManager } from "@/server/auth";
import { ActionButton } from "@/ui/ActionButton";
import { Button, ButtonLink } from "@/ui/Button";
import { ChannelAction } from "@/ui/ChannelButton";
import { Kpi, List, ListItem, PageHeader, StatusBadge } from "@/ui/primitives";
import {
  approveAndSendAction,
  regenerateAction,
  remindAvailabilityAction,
  remindAvailabilityAllAction,
} from "../_actions/round";
import { RoundBoardView } from "./RoundBoardView";

export const metadata: Metadata = { title: "Kolo · LineUp" };

const roundHref = (leagueId: string, number?: number) =>
  number ? `/kolo?liga=${leagueId}&kolo=${number}` : `/kolo?liga=${leagueId}`;

function LeagueTabs({ leagues, current }: { leagues: LeagueOption[]; current: string }) {
  return (
    <nav className="lu-tabs" aria-label="Lige">
      {leagues.map((league) => (
        <Link
          key={league.id}
          href={roundHref(league.id)}
          aria-current={league.id === current ? "page" : undefined}
        >
          {league.name}
        </Link>
      ))}
    </nav>
  );
}

function MissingAvailability({
  roundId,
  teams,
  lock,
  channelLabel,
}: {
  roundId: string;
  teams: RoundBoard["missingAvailability"];
  lock: AvailabilityLock;
  channelLabel: string;
}) {
  return (
    <section className="lu-card" aria-labelledby="bez-dostupnosti">
      <div className="lu-spread">
        <div>
          <h2 id="bez-dostupnosti" className="lu-section-title">
            Bez dostupnosti: {count(teams.length, NOUN.team)}
          </h2>
          <p className="lu-muted">
            {lock.passed
              ? "Dostupnost je zaključana, pa ove ekipe nemaju termin u predlogu."
              : `Rok za unos je do ${formatDeadline(lock.deadline)}. Bez dostupnosti ekipa ne dobija termin.`}
          </p>
        </div>
        <ChannelAction
          action={remindAvailabilityAllAction.bind(null, roundId)}
          label="Podseti sve u grupi"
          variant="secondary"
        />
      </div>
      <List label="Ekipe bez dostupnosti">
        {teams.map((team) => (
          <ListItem
            key={team.id}
            title={team.name}
            meta={`Kapiten ${team.captainName}`}
            action={
              <ChannelAction
                variant="item"
                action={remindAvailabilityAction.bind(null, roundId, team.id)}
                label={`Podseti na ${channelLabel}`}
              />
            }
          />
        ))}
      </List>
    </section>
  );
}

export default async function RoundPage({ searchParams }: PageProps<"/kolo">) {
  const query = await searchParams;
  const { deps, venueId } = await requireManager();
  const requested = Number(searchParam(query, "kolo"));
  const number = Number.isInteger(requested) && requested > 0 ? requested : undefined;
  const page = await openRoundBoard(deps, venueId, {
    leagueId: searchParam(query, "liga"),
    number,
  });

  if (page.kind === "no_leagues") {
    return (
      <>
        <PageHeader title="Kolo" />
        <div className="lu-card">
          <p>Još nema liga. Napravite ligu i dodajte ekipe da biste rasporedili prvo kolo.</p>
          <div className="lu-actions">
            <ButtonLink href="/lige" variant="primary">
              Napravi ligu
            </ButtonLink>
          </div>
        </div>
      </>
    );
  }
  if (page.kind === "no_teams") {
    return (
      <>
        <PageHeader eyebrow={page.league.name} title="Kolo" />
        <LeagueTabs leagues={page.leagues} current={page.league.id} />
        <div className="lu-card">
          <p>Za raspored su potrebne bar dve ekipe u ligi {page.league.name}.</p>
          <div className="lu-actions">
            <ButtonLink href={`/ekipe?liga=${page.league.id}`} variant="primary">
              Dodaj ekipe
            </ButtonLink>
          </div>
        </div>
      </>
    );
  }

  const { board } = page;
  const { league, round, stats } = board;
  if (number !== undefined && number !== round.number) redirect(roundHref(league.id, round.number));
  const firstDay = board.days[0]?.date;
  const lastDay = board.days.at(-1)?.date;
  const span = firstDay && lastDay ? formatDateSpan(firstDay, lastDay) : "";
  const unscheduled = stats.total - stats.scheduled;

  return (
    <>
      <PageHeader
        eyebrow={`${league.name} · ${span}`}
        title={`Kolo ${round.number}`}
        actions={
          round.status === "draft" ? (
            <>
              <ActionButton action={regenerateAction.bind(null, round.id)} variant="secondary">
                Napravi predlog ponovo
              </ActionButton>
              {unscheduled === 0 && stats.total > 0 ? (
                <ChannelAction
                  action={approveAndSendAction.bind(null, round.id)}
                  label="Odobri i pošalji"
                  variant="primary"
                />
              ) : (
                <Button variant="primary" disabled title="Svaki meč mora imati termin">
                  Odobri i pošalji
                </Button>
              )}
            </>
          ) : (
            <StatusBadge kind="ok">Poslato kapitenima</StatusBadge>
          )
        }
      />
      <LeagueTabs leagues={board.leagues} current={league.id} />
      <div className="lu-spread">
        {round.number > 1 ? (
          <Link className="lu-pager-link" href={roundHref(league.id, round.number - 1)}>
            ← Kolo {round.number - 1}
          </Link>
        ) : (
          <span />
        )}
        <span className="lu-muted">
          Kolo {round.number} od {board.totalRounds}
        </span>
        {round.number < board.totalRounds ? (
          <Link className="lu-pager-link" href={roundHref(league.id, round.number + 1)}>
            Kolo {round.number + 1} →
          </Link>
        ) : (
          <span />
        )}
      </div>
      <section className="lu-kpis" aria-label="Stanje rasporeda">
        <Kpi value={`${stats.scheduled}/${stats.total}`} label="mečeva raspoređeno" />
        <Kpi
          value={stats.withoutCommonSlot}
          label="meč bez zajedničkog termina"
          strong={stats.withoutCommonSlot > 0}
        />
        <Kpi
          value={`${stats.availabilityEntered}/${stats.teamCount}`}
          label="ekipa unelo dostupnost"
        />
      </section>
      {round.status === "draft" && unscheduled > 0 && (
        <p className="lu-muted">
          Kolo se šalje kada svaki meč ima termin ili je prebačen u sledeće kolo.
        </p>
      )}
      {round.status === "draft" && board.missingAvailability.length > 0 && (
        <MissingAvailability
          roundId={round.id}
          teams={board.missingAvailability}
          lock={board.availabilityLock}
          channelLabel={deps.channel.label}
        />
      )}
      <RoundBoardView key={round.id} board={board} initialMatchId={searchParam(query, "mec")} />
    </>
  );
}
