import { availabilityKey } from "@/domain/scheduling/slots";
import {
  approveAndSend,
  moveMatch,
  openRoundBoard,
  postponeMatch,
  regenerateRound,
  swapOpponents,
} from "./rounds";
import { addCourts, addLeague, openBoard } from "./testing/fixtures";
import { createTestContext } from "./testing/in-memory";

async function setup(options: Parameters<typeof addLeague>[1] = { teams: 6 }) {
  const ctx = createTestContext();
  const courts = await addCourts(ctx);
  const { league, teams } = await addLeague(ctx, options);
  return { ctx, courts, league, teams };
}

describe("round lifecycle", () => {
  it("has no board before there is a league with two teams", async () => {
    const ctx = createTestContext();
    expect(await openRoundBoard(ctx.deps, ctx.venue.id, {})).toEqual({ kind: "no_leagues" });
    const { league } = await addLeague(ctx, { teams: 1 });
    expect(await openRoundBoard(ctx.deps, ctx.venue.id, {})).toMatchObject({
      kind: "no_teams",
      league: { id: league.id },
    });
    expect(ctx.db.rounds).toEqual([]);
  });

  it("drops a new draft whose planning failed, so the next visit plans it again", async () => {
    const { ctx, league } = await setup();
    const { replaceForRound } = ctx.deps.repos.matches;
    ctx.deps.repos.matches.replaceForRound = () => Promise.reject(new Error("Termin je zauzet."));
    await expect(openRoundBoard(ctx.deps, ctx.venue.id, { leagueId: league.id })).rejects.toThrow(
      "Termin je zauzet.",
    );
    expect(ctx.db.rounds).toEqual([]);

    ctx.deps.repos.matches.replaceForRound = replaceForRound;
    const board = await openBoard(ctx, { leagueId: league.id });
    expect(board.matches).toHaveLength(3);
  });

  it("carries a pair moved to the next round twice into the following round once", async () => {
    const { ctx, league } = await setup({ teams: 4 });
    const first = await openBoard(ctx, { leagueId: league.id });
    const moved = first.matches[0]!;
    const samePair = (match: { homeTeamId: string; awayTeamId: string }) =>
      [match.homeTeamId, match.awayTeamId].sort().join() ===
      [moved.homeTeamId, moved.awayTeamId].sort().join();
    await postponeMatch(ctx.deps, ctx.venue.id, moved.id);
    await approveAndSend(ctx.deps, ctx.venue.id, first.round.id);

    const second = await openBoard(ctx, { leagueId: league.id, number: 2 });
    await postponeMatch(ctx.deps, ctx.venue.id, second.matches.find(samePair)!.id);
    await approveAndSend(ctx.deps, ctx.venue.id, second.round.id);

    const third = await openBoard(ctx, { leagueId: league.id, number: 3 });
    expect(third.matches.filter(samePair)).toHaveLength(1);
    expect(third.matches).toHaveLength(3);
  });

  it("opens the last round instead of creating one past the end of the season", async () => {
    const { ctx, league } = await setup();
    const board = await openBoard(ctx, { leagueId: league.id, number: 99 });
    expect(board.round.number).toBe(5);
    expect(ctx.db.rounds.map((round) => round.number)).toEqual([5]);
  });

  it("creates a draft with every pair placed in a free slot when the board is first opened", async () => {
    const { ctx, league } = await setup();
    const board = await openBoard(ctx, { leagueId: league.id });

    expect(board.round.number).toBe(1);
    expect(board.round.status).toBe("draft");
    expect(board.round.weekStart).toBe("2026-12-07");
    expect(board.stats).toEqual({
      scheduled: 3,
      total: 3,
      withoutCommonSlot: 0,
      availabilityEntered: 6,
      teamCount: 6,
    });
    const placed = board.days.flatMap((day) =>
      day.rows.flatMap((row) => row.cells.filter((cell) => cell.kind === "match")),
    );
    expect(placed).toHaveLength(3);
    expect(board.days.map((day) => day.date)).toEqual(["2026-12-08", "2026-12-09", "2026-12-10"]);
  });

  it("marks slots taken by other leagues on the board", async () => {
    const { ctx, league } = await setup();
    const other = await addLeague(ctx, { name: "Liga B", teams: 4 });
    await openBoard(ctx, { leagueId: other.league.id });

    const board = await openBoard(ctx, { leagueId: league.id });
    const cells = board.days.flatMap((day) => day.rows.flatMap((row) => row.cells));
    expect(cells.filter((cell) => cell.kind === "other_league")).toHaveLength(2);
    expect(cells.find((cell) => cell.kind === "other_league")).toMatchObject({
      leagueName: "Liga B",
    });
    expect(cells.filter((cell) => cell.kind === "match")).toHaveLength(3);
  });

  it("lists a decision with swap suggestions when two teams share no slot", async () => {
    const tue19 = availabilityKey(2, "19:00");
    const wed19 = availabilityKey(3, "19:00");
    const { ctx, league, teams } = await setup({
      teams: 4,
      // Round 1 pairs team 1 with team 4 and team 2 with team 3 (circle method).
      availability: (index) => (index === 0 ? [tue19] : index === 3 ? [wed19] : [tue19, wed19]),
    });
    const board = await openBoard(ctx, { leagueId: league.id });

    expect(board.stats.withoutCommonSlot).toBe(1);
    expect(board.decisions).toHaveLength(1);
    const [decision] = board.decisions;
    expect([decision!.match.homeTeamId, decision!.match.awayTeamId].sort()).toEqual(
      [teams[0]!.id, teams[3]!.id].sort(),
    );
    expect(decision!.swaps.length).toBeGreaterThan(0);
    expect(decision!.match.homeName).toBe("Liga A ekipa 1");
  });

  it("applies a swap so both new pairs get a slot", async () => {
    const tue19 = availabilityKey(2, "19:00");
    const wed19 = availabilityKey(3, "19:00");
    const { ctx, league } = await setup({
      teams: 4,
      availability: (index) => (index === 0 ? [tue19] : index === 3 ? [wed19] : [tue19, wed19]),
    });
    const board = await openBoard(ctx, { leagueId: league.id });
    const decision = board.decisions[0]!;
    const swap = decision.swaps[0]!;

    await swapOpponents(ctx.deps, ctx.venue.id, {
      matchId: decision.match.id,
      otherMatchId: swap.otherMatchId,
      pairs: swap.pairs,
    });

    const after = await openBoard(ctx, { leagueId: league.id });
    expect(after.stats.scheduled).toBe(2);
    expect(after.decisions).toEqual([]);
  });

  it("moves a draft match and warns when a team is not available then", async () => {
    const tue19 = availabilityKey(2, "19:00");
    const { ctx, courts, league } = await setup({
      teams: 2,
      availability: () => [tue19],
    });
    const board = await openBoard(ctx, { leagueId: league.id });
    const matchId = board.matches[0]!.id;

    const result = await moveMatch(ctx.deps, ctx.venue.id, {
      matchId,
      slot: { date: "2026-12-10", time: "22:00", courtId: courts[2]!.id },
    });

    expect(result.warnings).toEqual([
      "Liga A ekipa 1 nije prijavila dostupnost za taj termin.",
      "Liga A ekipa 2 nije prijavila dostupnost za taj termin.",
    ]);
    expect(result.match.slot).toEqual({
      date: "2026-12-10",
      time: "22:00",
      courtId: courts[2]!.id,
    });
    expect(result.match.status).toBe("draft");
  });

  it("refuses to move a match into an occupied slot", async () => {
    const { ctx, league } = await setup({ teams: 4 });
    const board = await openBoard(ctx, { leagueId: league.id });
    const [first, second] = board.matches;

    await expect(
      moveMatch(ctx.deps, ctx.venue.id, { matchId: first!.id, slot: second!.slot! }),
    ).rejects.toThrow("Termin je zauzet.");
  });

  it("regenerates a draft round from current availability", async () => {
    const { ctx, league } = await setup({ teams: 4 });
    const board = await openBoard(ctx, { leagueId: league.id });
    await regenerateRound(ctx.deps, ctx.venue.id, board.round.id);
    const after = await openBoard(ctx, { leagueId: league.id });
    expect(after.matches).toHaveLength(2);
    expect(after.matches.map((m) => m.id)).not.toEqual(board.matches.map((m) => m.id));
  });

  it("sends a complete round: matches wait for captains and the group message is prepared", async () => {
    const { ctx, league } = await setup({ teams: 4 });
    const board = await openBoard(ctx, { leagueId: league.id });

    const sent = await approveAndSend(ctx.deps, ctx.venue.id, board.round.id);

    expect(sent.delivery.text).toBe(
      "Kolo 1 (Liga A) je otvoreno. Potvrdite svoj meč preko ličnog linka do ponedeljka, 7. dec u 20:00. Hvala!",
    );
    const after = await openBoard(ctx, { leagueId: league.id, number: 1 });
    expect(after.round.status).toBe("sent");
    expect(after.matches.every((match) => match.status === "pending")).toBe(true);
    expect(ctx.db.messages).toHaveLength(1);
    await expect(regenerateRound(ctx.deps, ctx.venue.id, board.round.id)).rejects.toThrow(
      "Poslato kolo se ne pravi ponovo.",
    );
  });

  it("refuses to send while a match has no slot", async () => {
    const { ctx, league } = await setup({
      teams: 2,
      availability: (index) => [availabilityKey(2, index === 0 ? "19:00" : "20:00")],
    });
    const board = await openBoard(ctx, { leagueId: league.id });
    await expect(approveAndSend(ctx.deps, ctx.venue.id, board.round.id)).rejects.toThrow(
      "Prvo rešite mečeve bez termina.",
    );
  });

  it("resets confirmations when the manager moves a sent match", async () => {
    const { ctx, courts, league } = await setup({ teams: 2 });
    const board = await openBoard(ctx, { leagueId: league.id });
    await approveAndSend(ctx.deps, ctx.venue.id, board.round.id);
    const match = ctx.db.matches[0]!;
    ctx.db.matches[0] = { ...match, confirmedHome: true };

    const result = await moveMatch(ctx.deps, ctx.venue.id, {
      matchId: match.id,
      slot: { date: "2026-12-10", time: "22:00", courtId: courts[2]!.id },
    });
    expect(result.match).toMatchObject({ status: "pending", confirmedHome: false });
    expect(ctx.db.events.map((event) => event.type)).toContain("match_rescheduled");
  });

  it("carries a postponed match into the next round", async () => {
    const { ctx, league } = await setup({ teams: 4 });
    const first = await openBoard(ctx, { leagueId: league.id });
    const postponed = first.matches[0]!;
    await postponeMatch(ctx.deps, ctx.venue.id, postponed.id);
    await approveAndSend(ctx.deps, ctx.venue.id, first.round.id);

    const second = await openBoard(ctx, { leagueId: league.id });
    expect(second.round.number).toBe(2);
    expect(second.matches).toHaveLength(3);
    expect(
      second.matches.some(
        (m) => m.homeTeamId === postponed.homeTeamId && m.awayTeamId === postponed.awayTeamId,
      ),
    ).toBe(true);
  });
});
