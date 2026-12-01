import type { StandingsRow } from "@/domain/matches/standings";

const COLUMNS = [
  { short: "P", title: "Pobede" },
  { short: "N", title: "Nerešeno" },
  { short: "I", title: "Porazi" },
] as const;

/** League standings; the viewer's own team is marked. On a phone wins, draws and losses hide. */
export function StandingsTable({
  rows,
  label,
  mine,
}: {
  rows: readonly StandingsRow[];
  label: string;
  mine?: string;
}) {
  return (
    <div className="lu-table-wrap">
      <table className="lu-table lu-table--compact" aria-label={label}>
        <thead>
          <tr>
            <th scope="col" className="lu-num">
              #
            </th>
            <th scope="col">Ekipa</th>
            <th scope="col" className="lu-num">
              <abbr title="Odigrane utakmice">Ut</abbr>
            </th>
            {COLUMNS.map((column) => (
              <th key={column.short} scope="col" className="lu-num lu-wide">
                <abbr title={column.title}>{column.short}</abbr>
              </th>
            ))}
            <th scope="col" className="lu-num">
              Golovi
            </th>
            <th scope="col" className="lu-num">
              <abbr title="Bodovi">Bod</abbr>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.teamId}
              className={row.teamId === mine ? "lu-mine" : undefined}
              aria-current={row.teamId === mine ? "true" : undefined}
            >
              <td className="lu-num">{row.position}</td>
              <td>{row.name}</td>
              <td className="lu-num">{row.played}</td>
              <td className="lu-num lu-wide">{row.won}</td>
              <td className="lu-num lu-wide">{row.drawn}</td>
              <td className="lu-num lu-wide">{row.lost}</td>
              <td className="lu-num">
                {row.goalsFor}:{row.goalsAgainst}
              </td>
              <td className="lu-num lu-strong">{row.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
