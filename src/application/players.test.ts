import { markPlayerFound, ratePlayer } from "./captain";
import { playerLink } from "./links";
import {
  addPlayer,
  hideComment,
  leaveList,
  listPlayers,
  playerProfile,
  signupPlayer,
  signupPage,
  signupTarget,
  updateMyDays,
} from "./players";
import { addCourts, addLeague, sendRound } from "./testing/fixtures";
import { createTestContext } from "./testing/in-memory";

const SIGNUP = {
  name: "Marko Jovanović",
  phone: "064 111 1111",
  position: "goalkeeper",
  weekdays: [2, 4],
  consent: true,
};

describe("free players", () => {
  it("shows the venue on the public signup page", async () => {
    const ctx = createTestContext();
    const page = await signupPage(ctx.deps, "balon-liman");
    expect(page).toMatchObject({
      venueName: "Balon Liman",
      weekdays: [2, 3, 4],
      channelLabel: "Test",
    });
    await expect(signupPage(ctx.deps, "nepostoji")).rejects.toThrow("Balon nije pronađen.");
  });

  it("signs a player up with consent and returns the personal link", async () => {
    const ctx = createTestContext();
    const result = await signupPlayer(ctx.deps, "balon-liman", SIGNUP);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.link).toBe(`https://lineup.test/i/player:${result.player.id}:1`);
    expect(ctx.db.players[0]).toMatchObject({ phone: "+381641111111", active: true });
  });

  it("returns field errors instead of saving an invalid signup", async () => {
    const ctx = createTestContext();
    const result = await signupPlayer(ctx.deps, "balon-liman", { ...SIGNUP, consent: false });
    expect(result).toEqual({ ok: false, errors: { consent: "Potrebna je saglasnost." } });
    expect(ctx.db.players).toHaveLength(0);
  });

  it("updates and reactivates a player who signs up again with the same phone", async () => {
    const ctx = createTestContext();
    const first = await signupPlayer(ctx.deps, "balon-liman", SIGNUP);
    if (!first.ok) throw new Error("signup failed");
    await leaveList(
      ctx.deps,
      ctx.deps.tokens.sign({ kind: "player", id: first.player.id, version: 1 }),
    );
    const again = await signupPlayer(ctx.deps, "balon-liman", { ...SIGNUP, weekdays: [3] });
    expect(ctx.db.players).toHaveLength(1);
    expect(ctx.db.players[0]).toMatchObject({ active: true, weekdays: [3] });
    expect(again.ok && again.player.id).toBe(first.player.id);
  });

  it("shows the player's ratings and comments, and lets the manager hide a comment", async () => {
    const ctx = createTestContext(new Date("2026-12-01T09:00:00Z"));
    await addCourts(ctx);
    const { league, teams } = await addLeague(ctx, { teams: 2, availability: () => ["2@19:00"] });
    await sendRound(ctx, league.id);
    const match = ctx.db.matches[0]!;
    const signup = await signupPlayer(ctx.deps, "balon-liman", SIGNUP);
    if (!signup.ok) throw new Error("signup failed");
    const captain = ctx.deps.tokens.sign({ kind: "captain", id: match.homeTeamId, version: 1 });
    await markPlayerFound(ctx.deps, captain, match.id, signup.player.id);
    ctx.clock.set(new Date("2026-12-08T22:00:00Z"));
    await ratePlayer(ctx.deps, captain, match.id, 5, "Siguran na liniji.");

    const token = ctx.deps.tokens.sign({ kind: "player", id: signup.player.id, version: 1 });
    const profile = await playerProfile(ctx.deps, token);
    expect(profile).toMatchObject({ average: 5, count: 1, matches: 1 });
    const homeName = teams.find((team) => team.id === match.homeTeamId)!.name;
    expect(profile.comments).toEqual([
      {
        id: expect.any(String),
        teamName: homeName,
        date: "8. dec",
        score: 5,
        comment: "Siguran na liniji.",
      },
    ]);

    const list = await listPlayers(ctx.deps, ctx.venue.id);
    expect(list.rows[0]).toMatchObject({
      name: "Marko Jovanović",
      positionLabel: "Golman",
      daysLabel: "uto, čet",
      ratingLabel: "5,0 (1)",
      lastComment: { comment: "Siguran na liniji.", teamName: homeName },
    });
    expect(list.summary).toBe("1 igrač · 1 golman");

    await hideComment(ctx.deps, ctx.venue.id, ctx.db.ratings[0]!.id);
    expect((await playerProfile(ctx.deps, token)).comments).toEqual([]);
  });

  it("lets the manager add a player who agreed in person", async () => {
    const ctx = createTestContext();
    const result = await addPlayer(ctx.deps, ctx.venue.id, { ...SIGNUP, position: "both" });
    expect(result.ok).toBe(true);
    const list = await listPlayers(ctx.deps, ctx.venue.id);
    expect(list.rows[0]).toMatchObject({
      name: "Marko Jovanović",
      positionLabel: "Golman i polje",
    });
    expect(list.venueWeekdays).toEqual([2, 3, 4]);
    expect(await signupTarget(ctx.deps, ctx.venue.id)).toEqual({
      link: "https://lineup.test/prijava/balon-liman",
      slug: "balon-liman",
    });
  });

  it("lets a player change days and leave the list", async () => {
    const ctx = createTestContext();
    const signup = await signupPlayer(ctx.deps, "balon-liman", SIGNUP);
    if (!signup.ok) throw new Error("signup failed");
    const token = ctx.deps.tokens.sign({ kind: "player", id: signup.player.id, version: 1 });
    await updateMyDays(ctx.deps, token, [3]);
    await leaveList(ctx.deps, token);
    expect(ctx.db.players[0]).toMatchObject({ weekdays: [3], active: false });
    expect(playerLink(ctx.deps, ctx.db.players[0]!)).toBe(`https://lineup.test/i/${token}`);
  });
});
