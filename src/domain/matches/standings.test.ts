import { standings } from "./standings";

const teams = [
  { id: "lim", name: "Liman Kings" },
  { id: "grb", name: "Grbavica 021" },
  { id: "det", name: "Detelinara" },
  { id: "tel", name: "Telep FC" },
];

describe("standings", () => {
  it("lists every team with zeros before any result", () => {
    expect(standings(teams, []).map((row) => [row.position, row.teamId, row.points])).toEqual([
      [1, "det", 0],
      [2, "grb", 0],
      [3, "lim", 0],
      [4, "tel", 0],
    ]);
  });

  it("gives 3 points for a win and 1 for a draw, and counts goals", () => {
    const table = standings(teams, [
      { homeTeamId: "lim", awayTeamId: "grb", score: { home: 3, away: 1 } },
      { homeTeamId: "det", awayTeamId: "tel", score: { home: 2, away: 2 } },
      { homeTeamId: "grb", awayTeamId: "det", score: { home: 0, away: 1 } },
    ]);
    expect(table.find((row) => row.teamId === "lim")).toEqual({
      position: 2,
      teamId: "lim",
      name: "Liman Kings",
      played: 1,
      won: 1,
      drawn: 0,
      lost: 0,
      goalsFor: 3,
      goalsAgainst: 1,
      goalDifference: 2,
      points: 3,
    });
    expect(table.map((row) => [row.teamId, row.points])).toEqual([
      ["det", 4],
      ["lim", 3],
      ["tel", 1],
      ["grb", 0],
    ]);
  });

  it("breaks ties by goal difference, then goals scored, then name", () => {
    const table = standings(teams, [
      { homeTeamId: "lim", awayTeamId: "grb", score: { home: 1, away: 0 } },
      { homeTeamId: "det", awayTeamId: "tel", score: { home: 4, away: 3 } },
    ]);
    expect(table.map((row) => row.teamId)).toEqual(["det", "lim", "tel", "grb"]);

    const even = standings(teams, [
      { homeTeamId: "tel", awayTeamId: "grb", score: { home: 2, away: 1 } },
      { homeTeamId: "lim", awayTeamId: "det", score: { home: 2, away: 1 } },
    ]);
    expect(even.map((row) => row.teamId)).toEqual(["lim", "tel", "det", "grb"]);
  });

  it("ignores results of teams that are not in the league", () => {
    const table = standings(teams, [
      { homeTeamId: "lim", awayTeamId: "gone", score: { home: 5, away: 0 } },
    ]);
    expect(table.find((row) => row.teamId === "lim")?.points).toBe(3);
    expect(table).toHaveLength(4);
  });
});
