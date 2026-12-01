import type { Metadata } from "next";
import { pilotMetrics, type RoundMetrics } from "@/application/metrics";
import { formatDateShort, localDateOf } from "@/domain/time/calendar";
import { requireManager } from "@/server/auth";
import { Kpi, Note, PageHeader } from "@/ui/primitives";

export const metadata: Metadata = { title: "Metrike pilota · LineUp" };

/** Pilot goals from the product brief. */
const GOAL = { answeredOnTime: 0.8, hoursToComplete: 48 };

const percent = (part: number, whole: number) =>
  whole === 0 ? "—" : `${Math.round((part / whole) * 100)}%`;

function completion(round: RoundMetrics): string {
  if (round.completedAfterHours === null) return "u toku";
  return `${round.completedAfterHours} h`;
}

export default async function MetricsPage() {
  const { deps, venueId } = await requireManager();
  const metrics = await pilotMetrics(deps, venueId);
  const { answeredOnTime, hoursToComplete } = metrics;

  return (
    <>
      <PageHeader eyebrow="Pilot" title="Metrike" />
      <section className="lu-kpis" aria-label="Metrike pilota">
        <Kpi
          value={percent(answeredOnTime.count, answeredOnTime.total)}
          label={`kapitena odgovori preko linka do roka · cilj ${GOAL.answeredOnTime * 100}%`}
          strong={answeredOnTime.rate !== null && answeredOnTime.rate < GOAL.answeredOnTime}
        />
        <Kpi
          value={hoursToComplete.median === null ? "—" : `${hoursToComplete.median} h`}
          label={`od slanja kola do kompletnog rasporeda (medijana) · cilj do ${GOAL.hoursToComplete} h`}
          strong={hoursToComplete.median !== null && hoursToComplete.median > GOAL.hoursToComplete}
        />
        <Kpi
          value={`${hoursToComplete.within48}/${hoursToComplete.rounds}`}
          label={`kola kompletno za ${GOAL.hoursToComplete} h`}
        />
        <Kpi value={metrics.lateCancellations} label="kasnih otkazivanja (prazan termin)" />
        <Kpi value={metrics.managerDecisions} label="odluka menadžera umesto kapitena" />
      </section>
      {metrics.rounds.length === 0 ? (
        <p className="lu-card lu-card--muted">
          Metrike se pojavljuju kada pošaljete prvo kolo kapitenima.
        </p>
      ) : (
        <div className="lu-table-wrap">
          <table className="lu-table lu-table--stack">
            <thead>
              <tr>
                <th scope="col">Kolo</th>
                <th scope="col">Poslato</th>
                <th scope="col" className="lu-right">
                  Odgovori do roka
                </th>
                <th scope="col" className="lu-right">
                  Kompletan raspored
                </th>
                <th scope="col" className="lu-right">
                  Kasna otkazivanja
                </th>
                <th scope="col" className="lu-right">
                  Odluke menadžera
                </th>
              </tr>
            </thead>
            <tbody>
              {metrics.rounds.map((round) => (
                <tr key={round.roundId}>
                  <td className="lu-strong lu-nowrap">
                    {round.leagueName} · Kolo {round.number}
                  </td>
                  <td className="lu-nowrap" data-label="Poslato">
                    {formatDateShort(localDateOf(new Date(round.sentAt)))}
                  </td>
                  <td className="lu-right lu-nowrap" data-label="Odgovori do roka">
                    {round.answers.onTime}/{round.answers.total} (
                    {percent(round.answers.onTime, round.answers.total)})
                  </td>
                  <td className="lu-right lu-nowrap" data-label="Kompletan raspored">
                    {completion(round)}
                  </td>
                  <td className="lu-right" data-label="Kasna otkazivanja">
                    {round.lateCancellations}
                  </td>
                  <td className="lu-right" data-label="Odluke menadžera">
                    {round.managerDecisions}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Note>
        Odgovor preko linka je potvrda, predlog drugog termina, „ne odgovara nijedan“ ili
        otkazivanje koje je kapiten poslao sa svog linka pre roka za potvrdu. Raspored je kompletan
        kada je i poslednji meč kola potvrđen. Propale termine i vaše sate na dogovaranju beležite i
        van aplikacije, pre i tokom pilota, da biste ih uporedili.
      </Note>
    </>
  );
}
