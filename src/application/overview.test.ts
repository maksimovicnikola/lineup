import {
  alternativesFor,
  cancelLateMatch,
  confirmMatch,
  markPlayerFound,
  noneFits,
  proposeSlot,
  recordPlayerContact,
} from "./captain";
import { forwardProposal, getOverview, markDepositUsed, remindAll, remindTeam } from "./overview";
import { addCourts, addLeague, sendRound } from "./testing/fixtures";
import { createTestContext } from "./testing/in-memory";

async function weekInProgress() {
  const ctx = createTestContext(new Date("2026-12-07T09:00:00Z"));
  await addCourts(ctx);
  const a = await addLeague(ctx, { name: "Liga A", teams: 6, startDate: "2026-12-07" });
  const b = await addLeague(ctx, { name: "Liga B", teams: 4, startDate: "2026-12-07" });
  for (const league of [a.league, b.league]) {
    await sendRound(ctx, league.id);
  }
  const token = (teamId: string) =>
    ctx.deps.tokens.sign({ kind: "captain", id: teamId, version: 1 });
  return { ctx, a, b, token };
}

describe("overview", () => {
  it("summarises the current week across leagues", async () => {
    const { ctx, token } = await weekInProgress();
    const [first, second, third] = ctx.db.matches;
    await confirmMatch(ctx.deps, token(first!.homeTeamId), first!.id);
    await confirmMatch(ctx.deps, token(first!.awayTeamId), first!.id);
    await noneFits(ctx.deps, token(second!.homeTeamId), second!.id);
    await confirmMatch(ctx.deps, token(third!.homeTeamId), third!.id);

    const overview = await getOverview(ctx.deps, ctx.venue.id);
    expect(overview.dateLabel).toBe("Ponedeljak, 7. decembar");
    expect(overview.roundLabel).toBe("Kolo 1 · sve lige");
    expect(overview.kpis).toEqual({ confirmed: 1, waiting: 3, action: 1, total: 5 });
    expect(overview.actions).toHaveLength(1);
    expect(overview.actions[0]).toMatchObject({ kind: "needs_decision", leagueName: "Liga A" });
    // Third match: home confirmed, so only the away captain is waiting.
    expect(overview.waiting.map((row) => row.teamId)).not.toContain(third!.homeTeamId);
    expect(overview.waiting.map((row) => row.teamId)).toContain(third!.awayTeamId);
    expect(overview.waiting).toHaveLength(5);
    expect(overview.deadlineLabel).toBe("rok danas u 20:00");
  });

  it("asks the manager to forward a new slot proposal, then waits for the other captain", async () => {
    const { ctx, token } = await weekInProgress();
    const match = ctx.db.matches[0]!;
    const options = await alternativesFor(ctx.deps, token(match.homeTeamId), match.id);
    await proposeSlot(ctx.deps, token(match.homeTeamId), match.id, options.slots[0]!);

    const before = await getOverview(ctx.deps, ctx.venue.id);
    const action = before.actions.find((item) => item.matchId === match.id)!;
    expect(action.kind).toBe("new_slot_proposal");
    expect(action.text).toContain("predlaže");

    const delivery = await forwardProposal(ctx.deps, ctx.venue.id, match.id);
    expect(delivery.text).toContain("predlaže novi termin");
    expect(ctx.channel.prepared.at(-1)?.recipient.phone).toMatch(/^\+381/);

    const after = await getOverview(ctx.deps, ctx.venue.id);
    expect(after.actions.find((item) => item.matchId === match.id)).toBeUndefined();
    expect(after.waiting.some((row) => row.matchId === match.id)).toBe(true);
  });

  it("keeps a late cancellation as an action until the deposit is marked used", async () => {
    const { ctx, token } = await weekInProgress();
    const match = ctx.db.matches[0]!;
    const start = new Date(`${match.slot!.date}T${match.slot!.time}:00+01:00`);
    ctx.clock.set(new Date(start.getTime() - 18 * 3_600_000));
    const home = ctx.db.teams.find((team) => team.id === match.homeTeamId)!;
    await cancelLateMatch(ctx.deps, token(home.id), match.id, home.captainPhone.slice(-3));

    const overview = await getOverview(ctx.deps, ctx.venue.id);
    const action = overview.actions.find((item) => item.matchId === match.id)!;
    expect(action.kind).toBe("late_cancellation");
    expect(action.text).toContain("je otkazala 18 h pre meča");

    await markDepositUsed(ctx.deps, ctx.venue.id, match.id);
    const after = await getOverview(ctx.deps, ctx.venue.id);
    expect(after.actions.find((item) => item.matchId === match.id)).toBeUndefined();
  });

  it("prepares a reminder for one team and logs it", async () => {
    const { ctx } = await weekInProgress();
    const match = ctx.db.matches[0]!;
    const delivery = await remindTeam(ctx.deps, ctx.venue.id, match.id, match.homeTeamId);
    expect(delivery.text).toContain("Potvrdite do ponedeljka, 7. dec u 20:00");
    expect(ctx.db.messages.at(-1)).toMatchObject({ kind: "reminder", matchId: match.id });
  });

  it("shows a team looking for a free player until the captain marks one found", async () => {
    const { ctx, token } = await weekInProgress();
    const match = ctx.db.matches[0]!;
    const keeper = await ctx.deps.repos.players.create(ctx.venue.id, {
      name: "Marko J.",
      phone: "+381641111111",
      position: "goalkeeper",
      weekdays: [2, 3, 4],
    });
    const home = ctx.db.teams.find((team) => team.id === match.homeTeamId)!;
    const captain = token(home.id);
    await recordPlayerContact(ctx.deps, captain, match.id, keeper.id, "goalkeeper");

    const before = await getOverview(ctx.deps, ctx.venue.id);
    expect(before.searching).toEqual([
      expect.objectContaining({
        matchId: match.id,
        teamId: home.id,
        title: `${home.name} traži golmana`,
        contacted: ["Marko J."],
      }),
    ]);

    await markPlayerFound(ctx.deps, captain, match.id, keeper.id);
    expect((await getOverview(ctx.deps, ctx.venue.id)).searching).toEqual([]);
  });

  it("prepares one group reminder naming every team that has not confirmed", async () => {
    const { ctx } = await weekInProgress();
    const delivery = await remindAll(ctx.deps, ctx.venue.id);
    expect(delivery.text).toMatch(/^Podsetnik: još nisu potvrdile ekipe /);
    expect(delivery.text).toContain("Liga A ekipa 1");
  });
});
