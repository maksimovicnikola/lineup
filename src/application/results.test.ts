import { cancelLateMatch, captainHome } from "./captain";
import {
  answerMatchResult,
  captainTable,
  disputedResults,
  reportMatchResult,
  resultsBoard,
  setMatchResult,
} from "./results";
import { approveAndSend } from "./rounds";
import { addCourts, addLeague, openBoard, sendRound } from "./testing/fixtures";
import { createTestContext } from "./testing/in-memory";

const HOUR = 3_600_000;

async function sentMatch(teams = 2) {
  const ctx = createTestContext(new Date("2026-12-01T09:00:00Z"));
  await addCourts(ctx);
  const { league } = await addLeague(ctx, { teams });
  await sendRound(ctx, league.id);
  const match = ctx.db.matches[0]!;
  const start = new Date(`${match.slot!.date}T${match.slot!.time}:00+01:00`).getTime();
  const token = (id: string) => ctx.deps.tokens.sign({ kind: "captain", id, version: 1 });
  const name = (id: string) => ctx.db.teams.find((team) => team.id === id)!.name;
  return {
    ctx,
    league,
    match,
    start,
    home: token(match.homeTeamId),
    away: token(match.awayTeamId),
    homeName: name(match.homeTeamId),
    awayName: name(match.awayTeamId),
  };
}

async function board(ctx: Awaited<ReturnType<typeof sentMatch>>["ctx"], number?: number) {
  const page = await resultsBoard(ctx.deps, ctx.venue.id, { number });
  if (page.kind !== "board") throw new Error("Nema lige");
  return page;
}

describe("match results", () => {
  it("counts a captain's score once the other team confirms it", async () => {
    const { ctx, league, match, start, home, away, homeName, awayName } = await sentMatch();
    await expect(reportMatchResult(ctx.deps, home, match.id, { home: 3, away: 1 })).rejects.toThrow(
      "Rezultat se upisuje posle početka meča.",
    );

    ctx.clock.set(new Date(start + 2 * HOUR));
    await reportMatchResult(ctx.deps, home, match.id, { home: 3, away: 1 });
    expect((await captainTable(ctx.deps, home)).table.every((row) => row.played === 0)).toBe(true);

    await answerMatchResult(ctx.deps, away, match.id, true);
    const { table } = await captainTable(ctx.deps, away);
    expect(table.map((row) => [row.name, row.played, row.points, row.goalsFor])).toEqual([
      [homeName, 1, 3, 3],
      [awayName, 1, 0, 1],
    ]);
    const history = (await openBoard(ctx, { leagueId: league.id, number: 1 })).history[match.id]!;
    expect(history.slice(-2).map((entry) => [entry.text, entry.via])).toEqual([
      [`${homeName} je upisala rezultat 3:1`, "lični link"],
      [`${awayName} je potvrdila rezultat`, "lični link"],
    ]);
  });

  it("sends a disputed score to the manager, whose score is final", async () => {
    const { ctx, league, match, start, home, away, homeName, awayName } = await sentMatch();
    ctx.clock.set(new Date(start + 2 * HOUR));
    await reportMatchResult(ctx.deps, away, match.id, { home: 2, away: 2 });
    await expect(reportMatchResult(ctx.deps, home, match.id, { home: 3, away: 2 })).rejects.toThrow(
      "Druga ekipa je već upisala rezultat",
    );
    await answerMatchResult(ctx.deps, home, match.id, false);

    expect(await disputedResults(ctx.deps, ctx.venue.id)).toEqual([
      expect.objectContaining({
        matchId: match.id,
        score: { home: 2, away: 2 },
        text: expect.stringContaining(
          `Ekipa ${awayName} je upisala 2:2, a ekipa ${homeName} kaže da rezultat nije tačan`,
        ),
      }),
    ]);
    expect((await board(ctx)).rows[0]).toMatchObject({ state: "disputed", editable: true });

    await setMatchResult(ctx.deps, ctx.venue.id, match.id, { home: 3, away: 2 });
    expect(await disputedResults(ctx.deps, ctx.venue.id)).toEqual([]);
    expect((await board(ctx)).rows[0]).toMatchObject({
      state: "confirmed",
      detail: "Upisao menadžer",
      score: { home: 3, away: 2 },
    });
    await expect(reportMatchResult(ctx.deps, away, match.id, { home: 0, away: 0 })).rejects.toThrow(
      "Rezultat je već potvrđen.",
    );
    const history = (await openBoard(ctx, { leagueId: league.id, number: 1 })).history[match.id]!;
    expect(history.slice(-3).map((entry) => [entry.text, entry.via])).toEqual([
      [`${awayName} je upisala rezultat 2:2`, "lični link"],
      [`${homeName} je osporila rezultat, odlučuje menadžer`, "lični link"],
      ["Menadžer je upisao rezultat 3:2", "aplikacija"],
    ]);
  });

  it("lets a score stand when the other team does not dispute it within 48 hours", async () => {
    const { ctx, match, start, home, away, homeName, awayName } = await sentMatch();
    ctx.clock.set(new Date(start + 2 * HOUR));
    await reportMatchResult(ctx.deps, away, match.id, { home: 0, away: 1 });
    expect((await board(ctx)).rows[0]).toMatchObject({
      state: "reported",
      detail: `Upisala ekipa ${awayName} · čeka potvrdu ekipe ${homeName}`,
    });

    ctx.clock.set(new Date(start + 50 * HOUR));
    const later = await board(ctx);
    expect(later.rows[0]).toMatchObject({
      state: "confirmed",
      detail: `Važi: ekipa ${homeName} ga nije osporila za 48 h`,
    });
    expect(later.table[0]).toMatchObject({ name: awayName, points: 3 });
    await expect(answerMatchResult(ctx.deps, home, match.id, false)).rejects.toThrow(
      "Nema rezultata koji čeka potvrdu.",
    );
  });

  it("shows each captain the played matches whose score is still open", async () => {
    const { ctx, match, start, home, away } = await sentMatch();
    expect((await captainHome(ctx.deps, home)).results).toEqual([]);

    const end = start + ctx.venue.settings.matchMinutes * 60_000;
    ctx.clock.set(new Date(end + 60_000));
    expect((await captainHome(ctx.deps, home)).results).toEqual([
      expect.objectContaining({ matchId: match.id, roundNumber: 1, kind: "enter", score: null }),
    ]);

    ctx.clock.set(new Date(end + 8 * 24 * HOUR));
    expect((await captainHome(ctx.deps, home)).results).toEqual([]);

    await reportMatchResult(ctx.deps, home, match.id, { home: 1, away: 0 });
    expect((await captainHome(ctx.deps, home)).results[0]).toMatchObject({
      kind: "waiting",
      score: { home: 1, away: 0 },
    });
    expect((await captainHome(ctx.deps, away)).results[0]).toMatchObject({ kind: "answer" });

    await answerMatchResult(ctx.deps, away, match.id, true);
    expect((await captainHome(ctx.deps, away)).results).toEqual([]);
  });

  it("registers a late cancellation as 3:0 for the other team until the manager decides", async () => {
    const { ctx, match, start, home, away, homeName, awayName } = await sentMatch();
    ctx.clock.set(new Date(start - 5 * HOUR));
    const captain = ctx.db.teams.find((team) => team.id === match.homeTeamId)!;
    await cancelLateMatch(ctx.deps, home, match.id, captain.captainPhone.slice(-3));

    expect((await captainTable(ctx.deps, away)).table[0]).toMatchObject({
      name: awayName,
      points: 3,
      goalsFor: 3,
    });
    expect((await board(ctx)).rows[0]).toMatchObject({
      state: "forfeit",
      detail: `Službeni rezultat: ekipa ${homeName} je kasno otkazala`,
      score: { home: 0, away: 3 },
      editable: true,
    });
    await expect(reportMatchResult(ctx.deps, away, match.id, { home: 0, away: 3 })).rejects.toThrow(
      "Za ovaj meč se ne upisuje rezultat.",
    );

    await setMatchResult(ctx.deps, ctx.venue.id, match.id, { home: 1, away: 1 });
    const { table } = await captainTable(ctx.deps, away);
    expect(table.map((row) => row.points)).toEqual([1, 1]);
  });

  it("opens the latest round with a played match and pages between sent rounds", async () => {
    const { ctx, league, start } = await sentMatch(4);
    const second = await openBoard(ctx, { leagueId: league.id, number: 2 });
    await approveAndSend(ctx.deps, ctx.venue.id, second.round.id);

    expect((await board(ctx)).round).toEqual({ number: 1, previous: null, next: 2 });
    ctx.clock.set(new Date(start + HOUR));
    const first = await board(ctx);
    expect(first.round).toEqual({ number: 1, previous: null, next: 2 });
    expect(first.rows).toHaveLength(2);

    const upcoming = await board(ctx, 2);
    expect(upcoming.round).toEqual({ number: 2, previous: 1, next: null });
    expect(upcoming.rows.every((row) => row.state === "upcoming" && !row.editable)).toBe(true);
  });
});
