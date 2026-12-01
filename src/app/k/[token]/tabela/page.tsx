import { captainTable } from "@/application/results";
import { withLink } from "@/app/_shared/link";
import { RESULT_STANDS_AFTER_HOURS } from "@/domain/matches/result";
import { BackLink, Note } from "@/ui/primitives";
import { StandingsTable } from "@/ui/StandingsTable";

export default async function CaptainTablePage({ params }: PageProps<"/k/[token]/tabela">) {
  const { token } = await params;
  return withLink(async (deps) => {
    const { team, league, table } = await captainTable(deps, token);
    return (
      <>
        <BackLink href={`/k/${token}`} />
        <p className="lu-muted">
          {team.name} · {league.name}
        </p>
        <h1 className="lu-display">Tabela lige</h1>
        <StandingsTable rows={table} label={`Tabela: ${league.name}`} mine={team.id} />
        <Note>
          Pobeda nosi 3 boda, nerešeno 1. Pri istom broju bodova odlučuje gol-razlika, pa broj datih
          golova. Rezultat ulazi u tabelu kad ga druga ekipa potvrdi ili kad ga ne ospori za{" "}
          {RESULT_STANDS_AFTER_HOURS} h.
        </Note>
      </>
    );
  });
}
