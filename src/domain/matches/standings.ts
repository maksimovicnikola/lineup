import type { Score } from "./result";

export type StandingsRow = {
  position: number;
  teamId: string;
  name: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
};

export type ScoredMatch = { homeTeamId: string; awayTeamId: string; score: Score };

const POINTS = { win: 3, draw: 1, loss: 0 };

/** League table: points, then goal difference, then goals scored, then name. */
export function standings(
  teams: readonly { id: string; name: string }[],
  results: readonly ScoredMatch[],
): StandingsRow[] {
  const rows = new Map(
    teams.map((team) => [
      team.id,
      {
        position: 0,
        teamId: team.id,
        name: team.name,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        goalDifference: 0,
        points: 0,
      },
    ]),
  );
  const add = (teamId: string, scored: number, conceded: number) => {
    const row = rows.get(teamId);
    if (!row) return;
    row.played += 1;
    row.goalsFor += scored;
    row.goalsAgainst += conceded;
    row.goalDifference = row.goalsFor - row.goalsAgainst;
    if (scored > conceded) {
      row.won += 1;
      row.points += POINTS.win;
    } else if (scored === conceded) {
      row.drawn += 1;
      row.points += POINTS.draw;
    } else {
      row.lost += 1;
      row.points += POINTS.loss;
    }
  };
  for (const { homeTeamId, awayTeamId, score } of results) {
    add(homeTeamId, score.home, score.away);
    add(awayTeamId, score.away, score.home);
  }
  return [...rows.values()]
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.goalDifference - a.goalDifference ||
        b.goalsFor - a.goalsFor ||
        a.name.localeCompare(b.name, "sr"),
    )
    .map((row, index) => ({ ...row, position: index + 1 }));
}
