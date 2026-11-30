import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getRoundBoard } from "@/application/rounds";
import { formatDateSpan } from "@/domain/time/calendar";
import { requireManager } from "@/server/deps";
import { ActionButton } from "@/ui/ActionButton";
import { Button, ButtonLink } from "@/ui/Button";
import { ChannelAction } from "@/ui/ChannelButton";
import { Kpi, PageHeader, StatusBadge } from "@/ui/primitives";
import { approveAndSendAction, regenerateAction } from "../actions";
import { RoundBoardView } from "./RoundBoardView";

export const metadata: Metadata = { title: "Kolo · LineUp" };

function single(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function Board({ searchParams }: { searchParams: PageProps<"/kolo">["searchParams"] }) {
  const params = await searchParams;
  const { deps, venueId } = await requireManager();
  const leagues = await deps.repos.leagues.list(venueId);
  const first = leagues[0];
  if (!first) {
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
  const leagueId = leagues.some((league) => league.id === single(params.liga))
    ? single(params.liga)!
    : first.id;
  const requested = Number(single(params.kolo));
  const board = await getRoundBoard(deps, venueId, {
    leagueId,
    number: Number.isInteger(requested) && requested > 0 ? requested : undefined,
  });
  if (board.totalRounds > 0 && board.round.number > board.totalRounds) {
    redirect(`/kolo?liga=${leagueId}&kolo=${board.totalRounds}`);
  }
  const { round, stats } = board;
  const firstDay = board.days[0]?.date;
  const lastDay = board.days.at(-1)?.date;
  const span = firstDay && lastDay ? formatDateSpan(firstDay, lastDay) : "";
  const roundHref = (number: number) => `/kolo?liga=${leagueId}&kolo=${number}`;
  const unscheduled = stats.total - stats.scheduled;

  return (
    <>
      <PageHeader
        eyebrow={`${board.league.name} · ${span}`}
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
      <nav className="lu-tabs" aria-label="Lige">
        {board.leagues.map((league) => (
          <Link
            key={league.id}
            href={`/kolo?liga=${league.id}`}
            aria-current={league.id === leagueId ? "page" : undefined}
          >
            {league.name}
          </Link>
        ))}
      </nav>
      <div className="lu-spread">
        {round.number > 1 ? (
          <Link href={roundHref(round.number - 1)}>← Kolo {round.number - 1}</Link>
        ) : (
          <span />
        )}
        <span className="lu-muted">
          Kolo {round.number} od {board.totalRounds}
        </span>
        {round.number < board.totalRounds ? (
          <Link href={roundHref(round.number + 1)}>Kolo {round.number + 1} →</Link>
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
      <RoundBoardView key={round.id} board={board} initialMatchId={single(params.mec)} />
    </>
  );
}

export default function RoundPage(props: PageProps<"/kolo">) {
  return (
    <Suspense fallback={<div className="lu-skeleton" aria-label="Učitavanje kola" />}>
      <Board searchParams={props.searchParams} />
    </Suspense>
  );
}
