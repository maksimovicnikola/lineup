import { confirmMatch } from "./captain";
import { pilotMetrics } from "./metrics";
import { confirmForTeams } from "./overview";
import { approveAndSend, postponeMatch } from "./rounds";
import { addCourts, addLeague, openBoard, sendRound } from "./testing/fixtures";
import { createTestContext } from "./testing/in-memory";

describe("pilot metrics", () => {
  it("measures answers through the link by the deadline and the time to a full schedule", async () => {
    const ctx = createTestContext(new Date("2026-12-01T09:00:00Z"));
    await addCourts(ctx);
    const { league } = await addLeague(ctx, { teams: 4 });
    await sendRound(ctx, league.id);
    const [first, second] = ctx.db.matches;
    const token = (id: string) => ctx.deps.tokens.sign({ kind: "captain", id, version: 1 });

    expect((await pilotMetrics(ctx.deps, ctx.venue.id)).rounds[0]).toMatchObject({
      answers: { onTime: 0, total: 4 },
      completedAfterHours: null,
    });

    ctx.clock.set(new Date("2026-12-02T09:00:00Z"));
    await confirmMatch(ctx.deps, token(first!.homeTeamId), first!.id);
    await confirmMatch(ctx.deps, token(first!.awayTeamId), first!.id);
    await confirmMatch(ctx.deps, token(second!.homeTeamId), second!.id);
    // The away captain of the second match never answers; after the second deadline the
    // manager confirms for them.
    ctx.clock.set(new Date("2026-12-08T08:00:00Z"));
    await confirmForTeams(ctx.deps, ctx.venue.id, second!.id);

    const metrics = await pilotMetrics(ctx.deps, ctx.venue.id);
    expect(metrics.rounds).toEqual([
      {
        roundId: second!.roundId,
        leagueName: "Liga A",
        number: 1,
        weekStart: "2026-12-07",
        sentAt: "2026-12-01T09:00:00.000Z",
        answers: { onTime: 3, total: 4 },
        completedAfterHours: 167,
        lateCancellations: 0,
        managerDecisions: 1,
      },
    ]);
    expect(metrics.answeredOnTime).toEqual({ count: 3, total: 4, rate: 0.75 });
    expect(metrics.hoursToComplete).toEqual({ median: 167, within48: 0, complete: 1, rounds: 1 });
    expect(metrics.managerDecisions).toBe(1);
  });

  it("counts the manager's decisions only after the round went out", async () => {
    const ctx = createTestContext(new Date("2026-12-01T09:00:00Z"));
    await addCourts(ctx);
    const { league } = await addLeague(ctx, { teams: 4 });
    const board = await openBoard(ctx, { leagueId: league.id });
    await postponeMatch(ctx.deps, ctx.venue.id, board.matches[0]!.id);
    await approveAndSend(ctx.deps, ctx.venue.id, board.round.id);

    expect((await pilotMetrics(ctx.deps, ctx.venue.id)).rounds[0]).toMatchObject({
      answers: { onTime: 0, total: 2 },
      managerDecisions: 0,
    });
  });

  it("has nothing to measure before the first round is sent", async () => {
    const ctx = createTestContext();
    const metrics = await pilotMetrics(ctx.deps, ctx.venue.id);
    expect(metrics.rounds).toEqual([]);
    expect(metrics.answeredOnTime.rate).toBeNull();
    expect(metrics.hoursToComplete.median).toBeNull();
  });
});
