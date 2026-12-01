import { alternativesFor, confirmMatch, proposeSlot } from "./captain";
import { confirmForTeams, forwardProposal } from "./overview";
import { addCourts, addLeague, openBoard, sendRound } from "./testing/fixtures";
import { createTestContext } from "./testing/in-memory";

describe("match history", () => {
  it("tells what happened to a match, who did it, when and through which channel", async () => {
    const ctx = createTestContext(new Date("2026-12-01T09:00:00Z"));
    await addCourts(ctx);
    const { league, teams } = await addLeague(ctx, { teams: 2 });
    await sendRound(ctx, league.id);
    const match = ctx.db.matches[0]!;
    const name = (id: string) => teams.find((team) => team.id === id)!.name;
    const token = (id: string) => ctx.deps.tokens.sign({ kind: "captain", id, version: 1 });

    ctx.clock.set(new Date("2026-12-01T10:15:00Z"));
    await confirmMatch(ctx.deps, token(match.homeTeamId), match.id);
    const options = await alternativesFor(ctx.deps, token(match.awayTeamId), match.id);
    await proposeSlot(ctx.deps, token(match.awayTeamId), match.id, options.slots[0]!);
    await forwardProposal(ctx.deps, ctx.venue.id, match.id);
    await confirmForTeams(ctx.deps, ctx.venue.id, match.id);

    const board = await openBoard(ctx, { leagueId: league.id });
    const history = board.history[match.id]!;
    expect(history.map((entry) => entry.text)).toEqual([
      "Kolo je poslato kapitenima",
      `${name(match.homeTeamId)} je potvrdila termin`,
      expect.stringMatching(
        new RegExp(
          `^${name(match.awayTeamId)} predlaže novi termin: \\S+, \\d+\\. dec u \\d\\d:\\d\\d, teren \\d$`,
        ),
      ),
      "Menadžer je javio predlog drugoj ekipi",
      `Menadžer je potvrdio u ime ekipe ${name(match.homeTeamId)}`,
      "Meč je potvrđen",
    ]);
    expect(history.map((entry) => entry.via)).toEqual([
      null,
      "lični link",
      "lični link",
      "Test",
      "aplikacija",
      "aplikacija",
    ]);
    expect(history[0]!.when).toBe("uto 1. dec u 10:00");
    expect(history[1]!.when).toBe("uto 1. dec u 11:15");
  });

  it("has no history while the round is a draft", async () => {
    const ctx = createTestContext(new Date("2026-12-01T09:00:00Z"));
    await addCourts(ctx);
    const { league } = await addLeague(ctx, { teams: 2 });
    expect((await openBoard(ctx, { leagueId: league.id })).history).toEqual({});
  });
});
