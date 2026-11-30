import { confirmMatch, noneFits } from "./captain";
import { listLeagues } from "./leagues";
import { approveAndSend, getRoundBoard } from "./rounds";
import { addCourts, addLeague } from "./testing/fixtures";
import { createTestContext } from "./testing/in-memory";

describe("leagues overview", () => {
  it("shows each league with its round and the most urgent status", async () => {
    const ctx = createTestContext(new Date("2026-12-07T09:00:00Z"));
    await addCourts(ctx);
    const a = await addLeague(ctx, { name: "Liga A", teams: 4 });
    const b = await addLeague(ctx, { name: "Liga B", teams: 4 });
    const c = await addLeague(ctx, { name: "Liga C", teams: 2 });
    for (const league of [a.league, b.league, c.league]) {
      const board = await getRoundBoard(ctx.deps, ctx.venue.id, { leagueId: league.id });
      await approveAndSend(ctx.deps, ctx.venue.id, board.round.id);
    }
    const token = (teamId: string) =>
      ctx.deps.tokens.sign({ kind: "captain", id: teamId, version: 1 });
    const [aMatch] = ctx.db.matches.filter((match) => match.leagueId === a.league.id);
    await noneFits(ctx.deps, token(aMatch!.homeTeamId), aMatch!.id);
    const [cMatch] = ctx.db.matches.filter((match) => match.leagueId === c.league.id);
    await confirmMatch(ctx.deps, token(cMatch!.homeTeamId), cMatch!.id);
    await confirmMatch(ctx.deps, token(cMatch!.awayTeamId), cMatch!.id);

    const result = await listLeagues(ctx.deps, ctx.venue.id);
    expect(result.summary).toBe("3 lige · 10 ekipa");
    expect(result.leagues.map((league) => [league.name, league.status, league.detail])).toEqual([
      ["Liga A", "action", "1 meč traži odluku"],
      ["Liga B", "waiting", "4 kapitena još nisu potvrdila"],
      ["Liga C", "confirmed", "Meč je potvrđen"],
    ]);
    expect(result.leagues[0]).toMatchObject({
      teamsLabel: "4 ekipe · jedan krug",
      roundNumber: 1,
      totalRounds: 3,
      openRound: 2,
    });
  });
});
