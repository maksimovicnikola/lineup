"use client";

import Link from "next/link";
import { useState, useTransition, type CSSProperties } from "react";
import type { HistoryEntry } from "@/application/history";
import type { BoardCell, BoardMatch, RoundBoard } from "@/application/rounds";
import { slotId, type SlotRef } from "@/domain/scheduling/slots";
import type { ActionResult } from "@/ui/action-result";
import { FormError, Note, StatusBadge } from "@/ui/primitives";
import { moveMatchAction, postponeAction, swapAction } from "../_actions/round";

const STATUS_LABEL: Record<BoardMatch["status"], string> = {
  draft: "Predlog",
  pending: "Čeka potvrdu",
  confirmed: "Potvrđen",
  reschedule_proposed: "Novi predlog",
  needs_decision: "Traži odluku",
  late_cancelled: "Kasno otkazan",
  cancelled: "Otkazan",
  postponed: "Pomeren",
};

function Cell({
  cell,
  selected,
  targeting,
  leagueName,
  onSelect,
  onTarget,
}: {
  cell: BoardCell;
  selected: boolean;
  targeting: boolean;
  leagueName: string;
  onSelect: (matchId: string) => void;
  onTarget: (slot: SlotRef) => void;
}) {
  if (cell.kind === "other_league") {
    return <div className="lu-cell">{cell.leagueName}</div>;
  }
  if (cell.kind === "rented") {
    return <div className="lu-cell">{cell.note ? `Iznajmljen · ${cell.note}` : "Iznajmljen"}</div>;
  }
  if (cell.kind === "free") {
    return targeting ? (
      <button
        type="button"
        className="lu-cell lu-cell--free lu-cell--target"
        onClick={() => onTarget(cell.slot)}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          onTarget(cell.slot);
        }}
      >
        Premesti ovde
      </button>
    ) : (
      <div className="lu-cell lu-cell--free">Slobodno</div>
    );
  }
  const { match } = cell;
  const warn = match.status === "needs_decision" || match.status === "reschedule_proposed";
  const classes = [
    "lu-cell",
    "lu-cell--match",
    selected && "lu-cell--selected",
    warn && "lu-cell--warn",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <button
      type="button"
      className={classes}
      aria-pressed={selected}
      draggable
      onDragStart={() => onSelect(match.id)}
      onClick={() => onSelect(match.id)}
    >
      <strong>
        {match.homeName} – {match.awayName}
      </strong>
      <span>{match.status === "draft" ? leagueName : STATUS_LABEL[match.status]}</span>
    </button>
  );
}

function MatchHistory({ entries }: { entries: HistoryEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <section className="lu-card" aria-labelledby="istorija">
      <h2 id="istorija" className="lu-section-title">
        Istorija meča
      </h2>
      <ol className="lu-history">
        {entries.map((entry) => (
          <li key={entry.id}>
            <span>{entry.text}</span>
            <span className="lu-muted">
              {entry.when}
              {entry.via && ` · ${entry.via}`}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function RoundBoardView({
  board,
  initialMatchId,
}: {
  board: RoundBoard;
  initialMatchId?: string;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(
    board.matches.some((match) => match.id === initialMatchId) ? initialMatchId! : null,
  );
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const selected = board.matches.find((match) => match.id === selectedId) ?? null;
  const decision =
    board.decisions.find((item) => item.match.id === selectedId) ?? board.decisions[0] ?? null;

  const run = <T,>(work: () => Promise<ActionResult<T>>, onDone?: (data: T) => void) =>
    startTransition(async () => {
      setError(null);
      const result = await work();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onDone?.(result.data);
      setSelectedId(null);
    });

  const move = (slot: SlotRef) => {
    if (selected) run(() => moveMatchAction(selected.id, slot), setWarnings);
  };

  const postponeChoice = (matchId: string) => (
    <button
      type="button"
      className="lu-choice"
      disabled={pending}
      onClick={() => run(() => postponeAction(matchId))}
    >
      <strong>Prebaci u sledeće kolo</strong>
      <span>Meč se dodaje rasporedu kola {board.round.number + 1}.</span>
    </button>
  );

  return (
    <div className="lu-columns lu-columns--aside">
      <section aria-label="Raspored kola" className="lu-stack" aria-busy={pending}>
        <div className="lu-board" style={{ "--courts": board.courts.length } as CSSProperties}>
          <div className="lu-board__head">Termin</div>
          {board.courts.map((court) => (
            <div key={court.id} className="lu-board__head">
              {court.name}
            </div>
          ))}
          {board.days.map((day) => (
            <div key={day.date} className="lu-board__group">
              <h3 className="lu-board__day">{day.label}</h3>
              {day.rows.map((row) => (
                <div key={row.time} className="lu-board__group">
                  <div className="lu-board__time">{row.time}</div>
                  {row.cells.map((cell) => (
                    <Cell
                      key={slotId(cell.slot)}
                      cell={cell}
                      selected={cell.kind === "match" && cell.match.id === selectedId}
                      targeting={selected !== null}
                      leagueName={board.league.name}
                      onSelect={(id) => setSelectedId((current) => (current === id ? null : id))}
                      onTarget={move}
                    />
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
        <Note>
          Izaberite ili prevucite meč na slobodan termin. Ako ekipa tada ne može, upozorenje se
          prikazuje odmah.
        </Note>
      </section>

      <aside className="lu-stack" aria-label="Odluke">
        <FormError error={error} />
        {warnings.length > 0 && (
          <div className="lu-card" role="status">
            <StatusBadge kind="late">Upozorenje</StatusBadge>
            {warnings.map((warning) => (
              <p key={warning}>{warning}</p>
            ))}
          </div>
        )}
        {decision && (
          <div className="lu-card">
            <div>
              <StatusBadge kind="decide">Traži odluku</StatusBadge>
            </div>
            <h2 className="lu-section-title">
              {decision.match.homeName} – {decision.match.awayName}
            </h2>
            <p className="lu-muted">Nemaju nijedan zajednički termin u ovom kolu.</p>
            {decision.swaps.slice(0, 2).map((swap, index) => (
              <button
                key={swap.otherMatchId}
                type="button"
                className={index === 0 ? "lu-choice lu-choice--recommended" : "lu-choice"}
                disabled={pending}
                onClick={() =>
                  run(() => swapAction(decision.match.id, swap.otherMatchId, swap.pairs))
                }
              >
                <span className="lu-spread">
                  <strong>Zameni protivnike</strong>
                  {index === 0 && <span>Preporuka</span>}
                </span>
                <span>{swap.label}. Oba para imaju zajednički termin.</span>
              </button>
            ))}
            <button
              type="button"
              className="lu-choice"
              aria-pressed={selectedId === decision.match.id}
              onClick={() => setSelectedId(decision.match.id)}
            >
              <strong>Postavi termin ručno</strong>
              <span>Vi birate slobodan termin, kapiteni ga potvrđuju.</span>
            </button>
            {postponeChoice(decision.match.id)}
          </div>
        )}
        {selected && selected.slot && (
          <div className="lu-card">
            <h2 className="lu-section-title">
              {selected.homeName} – {selected.awayName}
            </h2>
            <p className="lu-muted">
              {STATUS_LABEL[selected.status]}. Izaberite slobodan termin u rasporedu.
              {board.round.status === "sent" && " Kapiteni ponovo potvrđuju novi termin."}
            </p>
            {postponeChoice(selected.id)}
          </div>
        )}
        {selected && <MatchHistory entries={board.history[selected.id] ?? []} />}
        <div className="lu-card lu-card--muted">
          <p>
            Posle slanja kapiteni potvrđuju preko svog linka. Status svakog meča pratite na{" "}
            <Link href="/pregled">Pregledu</Link>.
          </p>
        </div>
      </aside>
    </div>
  );
}
