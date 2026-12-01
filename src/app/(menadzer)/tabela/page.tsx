import type { Metadata } from "next";
import Link from "next/link";
import { resultsBoard, type ResultRow } from "@/application/results";
import { searchParam } from "@/app/_shared/params";
import { RESULT_STANDS_AFTER_HOURS } from "@/domain/matches/result";
import { requireManager } from "@/server/auth";
import { ButtonLink } from "@/ui/Button";
import { Note, PageHeader, StatusBadge, type BadgeKind } from "@/ui/primitives";
import { ScoreForm } from "@/ui/ScoreForm";
import { StandingsTable } from "@/ui/StandingsTable";
import { setResultAction } from "../_actions/results";

export const metadata: Metadata = { title: "Tabela i rezultati · LineUp" };

const tableHref = (leagueId: string, number?: number) =>
  number ? `/tabela?liga=${leagueId}&kolo=${number}` : `/tabela?liga=${leagueId}`;

const BADGE: Record<ResultRow["state"], { kind: BadgeKind; label: string } | null> = {
  upcoming: null,
  missing: { kind: "wait", label: "Nema rezultata" },
  reported: { kind: "wait", label: "Čeka potvrdu" },
  confirmed: { kind: "ok", label: "Važi" },
  disputed: { kind: "decide", label: "Sporno" },
  forfeit: { kind: "late", label: "Kasno otkazan" },
};

function ResultCard({ row }: { row: ResultRow }) {
  const badge = BADGE[row.state];
  return (
    <article className="lu-card">
      <div className="lu-card__head">
        <h3 className="lu-section-title">
          {row.homeName} – {row.awayName}
        </h3>
        <span className="lu-score">
          {row.score ? `${row.score.home}:${row.score.away}` : "–:–"}
        </span>
      </div>
      <p className="lu-muted">
        {row.when} · {row.detail}
      </p>
      {badge && (
        <div>
          <StatusBadge kind={badge.kind}>{badge.label}</StatusBadge>
        </div>
      )}
      {row.editable && (
        <details className="lu-details" open={row.state === "disputed"}>
          <summary>{row.state === "missing" ? "Upiši rezultat" : "Ispravi rezultat"}</summary>
          <ScoreForm
            action={setResultAction.bind(null, row.matchId)}
            homeName={row.homeName}
            awayName={row.awayName}
            initial={row.score}
            submitLabel="Sačuvaj rezultat"
          />
        </details>
      )}
    </article>
  );
}

export default async function TablePage({ searchParams }: PageProps<"/tabela">) {
  const query = await searchParams;
  const { deps, venueId } = await requireManager();
  const requested = Number(searchParam(query, "kolo"));
  const board = await resultsBoard(deps, venueId, {
    leagueId: searchParam(query, "liga"),
    number: Number.isInteger(requested) && requested > 0 ? requested : undefined,
  });

  if (board.kind === "no_leagues") {
    return (
      <>
        <PageHeader title="Tabela i rezultati" />
        <div className="lu-card">
          <p>Još nema liga. Tabela se pravi od rezultata odigranih kola.</p>
          <div className="lu-actions">
            <ButtonLink href="/lige" variant="primary">
              Napravi ligu
            </ButtonLink>
          </div>
        </div>
      </>
    );
  }

  const { league, round } = board;
  return (
    <>
      <PageHeader eyebrow={league.name} title="Tabela i rezultati" />
      <nav className="lu-tabs" aria-label="Lige">
        {board.leagues.map((option) => (
          <Link
            key={option.id}
            href={tableHref(option.id)}
            aria-current={option.id === league.id ? "page" : undefined}
          >
            {option.name}
          </Link>
        ))}
      </nav>
      <div className="lu-columns">
        <section className="lu-stack" aria-labelledby="tabela">
          <h2 id="tabela" className="lu-section-title">
            Tabela
          </h2>
          <StandingsTable rows={board.table} label={`Tabela: ${league.name}`} />
          <Note>
            Pobeda nosi 3 boda, nerešeno 1. Pri istom broju bodova odlučuje gol-razlika, pa broj
            datih golova. Rezultat kapitena važi kad ga druga ekipa potvrdi ili ga ne ospori za{" "}
            {RESULT_STANDS_AFTER_HOURS} h; vaš rezultat važi odmah. Kasno otkazan meč se upisuje 3:0
            za drugu ekipu dok ga ne promenite.
          </Note>
        </section>
        <section className="lu-stack" aria-labelledby="rezultati">
          {round ? (
            <>
              <div className="lu-spread">
                {round.previous ? (
                  <Link className="lu-pager-link" href={tableHref(league.id, round.previous)}>
                    ← Kolo {round.previous}
                  </Link>
                ) : (
                  <span />
                )}
                <h2 id="rezultati" className="lu-section-title">
                  Rezultati · Kolo {round.number}
                </h2>
                {round.next ? (
                  <Link className="lu-pager-link" href={tableHref(league.id, round.next)}>
                    Kolo {round.next} →
                  </Link>
                ) : (
                  <span />
                )}
              </div>
              {board.rows.map((row) => (
                <ResultCard key={row.matchId} row={row} />
              ))}
            </>
          ) : (
            <>
              <h2 id="rezultati" className="lu-section-title">
                Rezultati
              </h2>
              <p className="lu-card lu-card--muted">
                Rezultati se upisuju kada pošaljete kolo kapitenima i mečevi se odigraju.
              </p>
            </>
          )}
        </section>
      </div>
    </>
  );
}
