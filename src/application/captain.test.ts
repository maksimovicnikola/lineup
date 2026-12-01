import { availabilityKey } from "@/domain/scheduling/slots";
import {
  alternativesFor,
  availabilityFor,
  cancelLateMatch,
  captainApp,
  captainHome,
  confirmMatch,
  freePlayersFor,
  markPlayerFound,
  noneFits,
  proposeSlot,
  ratePlayer,
  recordPlayerContact,
  saveAvailability,
  teamSchedule,
} from "./captain";
import { captainLink } from "./links";
import { addCourts, addLeague, sendRound } from "./testing/fixtures";
import { createTestContext } from "./testing/in-memory";

async function sentRound(availability?: (index: number) => string[]) {
  const ctx = createTestContext(new Date("2026-12-01T09:00:00Z"));
  const courts = await addCourts(ctx);
  const { league, teams } = await addLeague(ctx, { teams: 2, availability });
  await sendRound(ctx, league.id);
  const match = ctx.db.matches[0]!;
  const home = teams.find((team) => team.id === match.homeTeamId)!;
  const away = teams.find((team) => team.id === match.awayTeamId)!;
  const token = (team: { id: string }) =>
    ctx.deps.tokens.sign({ kind: "captain", id: team.id, version: 1 });
  return { ctx, courts, league, match, home, away, homeToken: token(home), awayToken: token(away) };
}

describe("captain link", () => {
  it("builds the personal link and rejects a link after it is replaced", async () => {
    const { ctx, home, homeToken } = await sentRound();
    expect(captainLink(ctx.deps, home)).toBe(`https://lineup.test/k/${homeToken}`);
    await ctx.deps.repos.teams.update(ctx.venue.id, home.id, { linkVersion: 2 });
    await expect(captainHome(ctx.deps, homeToken)).rejects.toThrow("Link više ne važi.");
  });

  it("names the home-screen app until the link is replaced", async () => {
    const { ctx, home, homeToken } = await sentRound();
    expect(await captainApp(ctx.deps, homeToken)).toEqual({
      teamName: home.name,
      venueName: ctx.venue.name,
    });
    await ctx.deps.repos.teams.update(ctx.venue.id, home.id, { linkVersion: 2 });
    await expect(captainApp(ctx.deps, homeToken)).rejects.toThrow("Link više ne važi.");
  });

  it("shows the next match with the opponent's confirmation and the deadline", async () => {
    const { ctx, away, homeToken, awayToken } = await sentRound();
    await confirmMatch(ctx.deps, awayToken, ctx.db.matches[0]!.id);

    const home = await captainHome(ctx.deps, homeToken);
    expect(home.next).toMatchObject({
      roundNumber: 1,
      opponentName: away.name,
      opponentConfirmed: true,
      confirmed: false,
      status: "pending",
      deadline: "Potvrdite do ponedeljka, 7. dec u 20:00",
      courtName: expect.stringMatching(/^Teren \d$/),
    });

    ctx.clock.set(new Date("2026-12-07T19:30:00Z"));
    expect((await captainHome(ctx.deps, homeToken)).next?.deadline).toBe(
      "Rok za potvrdu je prošao, potvrdite što pre",
    );
  });

  it("confirms the match when both captains accept and records history", async () => {
    const { ctx, match, homeToken, awayToken } = await sentRound();
    await confirmMatch(ctx.deps, homeToken, match.id);
    await confirmMatch(ctx.deps, awayToken, match.id);
    expect(ctx.db.matches[0]!.status).toBe("confirmed");
    expect(ctx.db.events.map((event) => [event.actor, event.type])).toEqual([
      ["home", "match_confirmed_by_team"],
      ["away", "match_confirmed_by_team"],
      ["away", "match_confirmed"],
    ]);
  });

  it("does not let a captain answer for another team's match", async () => {
    const { ctx, match } = await sentRound();
    const other = await addLeague(ctx, { name: "Liga B", teams: 2 });
    const token = ctx.deps.tokens.sign({ kind: "captain", id: other.teams[0]!.id, version: 1 });
    await expect(confirmMatch(ctx.deps, token, match.id)).rejects.toThrow(
      "Ekipa ne igra ovaj meč.",
    );
  });

  it("offers only free future slots where both teams can play, then sends a proposal", async () => {
    const keys = [availabilityKey(2, "19:00"), availabilityKey(4, "22:00")];
    const { ctx, match, homeToken } = await sentRound(() => keys);

    const options = await alternativesFor(ctx.deps, homeToken, match.id);
    expect(options.match.policy).toBe("free");
    expect(options.slots.map((slot) => `${slot.date} ${slot.time}`)).toEqual([
      "2026-12-08 19:00",
      "2026-12-08 19:00",
      "2026-12-10 22:00",
      "2026-12-10 22:00",
      "2026-12-10 22:00",
    ]);

    const chosen = options.slots[2]!;
    await proposeSlot(ctx.deps, homeToken, match.id, chosen);
    expect(ctx.db.matches[0]).toMatchObject({ status: "reschedule_proposed", proposedBy: "home" });
  });

  it("refuses a proposal for a slot that is not offered", async () => {
    const { ctx, match, courts, homeToken } = await sentRound(() => [availabilityKey(2, "19:00")]);
    await expect(
      proposeSlot(ctx.deps, homeToken, match.id, {
        date: "2026-12-09",
        time: "21:00",
        courtId: courts[0]!.id,
      }),
    ).rejects.toThrow("Taj termin više nije slobodan.");
  });

  it("hands the match to the manager when no slot fits", async () => {
    const { ctx, match, homeToken } = await sentRound();
    await noneFits(ctx.deps, homeToken, match.id);
    expect(ctx.db.matches[0]!.status).toBe("needs_decision");
  });

  it("cancels late only with the last three phone digits", async () => {
    const { ctx, match, home, homeToken } = await sentRound();
    const start = new Date(`${match.slot!.date}T${match.slot!.time}:00+01:00`);
    ctx.clock.set(new Date(start.getTime() - 5 * 3_600_000));

    await expect(cancelLateMatch(ctx.deps, homeToken, match.id, "999")).rejects.toThrow(
      "Poslednje 3 cifre telefona se ne poklapaju.",
    );
    await cancelLateMatch(ctx.deps, homeToken, match.id, home.captainPhone.slice(-3));
    expect(ctx.db.matches[0]).toMatchObject({ status: "late_cancelled", cancelledBy: "home" });
  });

  it("sends a captain who never entered availability to the availability screen first", async () => {
    const { ctx, home, homeToken } = await sentRound();
    await ctx.deps.repos.teams.update(ctx.venue.id, home.id, { availabilityUpdatedAt: null });
    expect((await captainHome(ctx.deps, homeToken)).availabilityEntered).toBe(false);
    expect((await availabilityFor(ctx.deps, homeToken)).firstTime).toBe(true);

    await saveAvailability(ctx.deps, homeToken, [availabilityKey(2, "19:00")]);
    expect((await captainHome(ctx.deps, homeToken)).availabilityEntered).toBe(true);
    expect((await availabilityFor(ctx.deps, homeToken)).firstTime).toBe(false);
  });

  it("saves availability limited to the venue grid", async () => {
    const { ctx, home, homeToken } = await sentRound();
    await saveAvailability(ctx.deps, homeToken, [
      availabilityKey(2, "21:00"),
      availabilityKey(3, "20:00"),
    ]);
    const saved = await ctx.deps.repos.teams.get(ctx.venue.id, home.id);
    expect(saved?.availability).toEqual(["2@21:00", "3@20:00"]);
    expect(saved?.availabilityUpdatedAt).toBe("2026-12-01T09:00:00.000Z");
    await expect(saveAvailability(ctx.deps, homeToken, ["1@08:00"])).rejects.toThrow(
      "Termin nije u rasporedu balona.",
    );
  });

  it("finds free players for the match day and prepares the request message", async () => {
    const { ctx, match, homeToken } = await sentRound(() => [availabilityKey(2, "19:00")]);
    const keeper = await ctx.deps.repos.players.create(ctx.venue.id, {
      name: "Marko J.",
      phone: "+381641111111",
      position: "goalkeeper",
      weekdays: [2, 4],
    });
    await ctx.deps.repos.players.create(ctx.venue.id, {
      name: "Aleksa M.",
      phone: "+381642222222",
      position: "field",
      weekdays: [2],
    });

    const result = await freePlayersFor(ctx.deps, homeToken, match.id, "goalkeeper");
    expect(result.players.map((player) => player.name)).toEqual(["Marko J."]);
    expect(result.players[0]!.delivery.text).toContain("fali golman");

    await markPlayerFound(ctx.deps, homeToken, match.id, keeper.id);
    expect(ctx.db.matches[0]!.homePlayerId).toBe(keeper.id);
  });

  it("records whom the captain wrote to, logs the request and records the player found", async () => {
    const { ctx, match, homeToken } = await sentRound(() => [availabilityKey(2, "19:00")]);
    const keeper = await ctx.deps.repos.players.create(ctx.venue.id, {
      name: "Marko J.",
      phone: "+381641111111",
      position: "goalkeeper",
      weekdays: [2],
    });

    await recordPlayerContact(ctx.deps, homeToken, match.id, keeper.id, "goalkeeper");
    expect(ctx.db.messages.at(-1)).toMatchObject({
      kind: "player_request",
      recipientName: "Marko J.",
      recipientPhone: "+381641111111",
      matchId: match.id,
    });
    expect(ctx.db.events.at(-1)).toMatchObject({
      actor: "home",
      type: "free_player_contacted",
      payload: { side: "home", playerId: keeper.id, position: "goalkeeper" },
    });

    await markPlayerFound(ctx.deps, homeToken, match.id, keeper.id);
    expect(ctx.db.events.at(-1)).toMatchObject({
      actor: "home",
      type: "free_player_found",
      payload: { side: "home", playerId: keeper.id },
    });
  });

  it("lets a captain rate the free player once after the match", async () => {
    const { ctx, match, homeToken } = await sentRound(() => [availabilityKey(2, "19:00")]);
    const keeper = await ctx.deps.repos.players.create(ctx.venue.id, {
      name: "Marko J.",
      phone: "+381641111111",
      position: "goalkeeper",
      weekdays: [2],
    });
    await markPlayerFound(ctx.deps, homeToken, match.id, keeper.id);

    await expect(ratePlayer(ctx.deps, homeToken, match.id, 5, "")).rejects.toThrow(
      "Ocena je moguća posle meča.",
    );
    ctx.clock.set(new Date("2026-12-08T22:00:00Z"));
    const schedule = await teamSchedule(ctx.deps, homeToken);
    expect(schedule.played[0]).toMatchObject({ toRate: { playerId: keeper.id, name: "Marko J." } });

    await ratePlayer(ctx.deps, homeToken, match.id, 5, "Siguran na liniji.");
    expect(ctx.db.ratings).toHaveLength(1);
    const after = await teamSchedule(ctx.deps, homeToken);
    expect(after.played[0]!.toRate).toBeNull();
  });

  it("tells when the next round is published", async () => {
    const ctx = createTestContext(new Date("2026-12-01T09:00:00Z"));
    await addCourts(ctx);
    const { league, teams } = await addLeague(ctx, { teams: 4 });
    await sendRound(ctx, league.id);
    const token = ctx.deps.tokens.sign({ kind: "captain", id: teams[0]!.id, version: 1 });
    expect((await teamSchedule(ctx.deps, token)).nextRound).toEqual({
      number: 2,
      expectedOn: "2026-12-07",
    });
  });

  it("announces no next round after the last round of the season", async () => {
    const { ctx, homeToken } = await sentRound();
    expect((await teamSchedule(ctx.deps, homeToken)).nextRound).toBeNull();
  });
});
