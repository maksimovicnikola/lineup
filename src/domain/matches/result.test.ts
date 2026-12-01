import type { Match } from "./match";
import {
  answerResult,
  finalScore,
  reportResult,
  resultState,
  setResultByManager,
  type MatchResult,
} from "./result";

const slot = { date: "2026-12-08", time: "20:00", courtId: "c1" };
const match: Pick<Match, "id" | "status" | "slot" | "cancelledBy"> & {
  result: MatchResult | null;
} = { id: "m1", status: "confirmed", slot, cancelledBy: null, result: null };

const before = new Date("2026-12-08T18:30:00Z");
const after = new Date("2026-12-08T20:15:00Z");

describe("match result", () => {
  it("lets a captain enter the score once the match has started", () => {
    expect(() => reportResult(match, "home", { home: 3, away: 2 }, before)).toThrow(
      "Rezultat se upisuje posle početka meča.",
    );
    const change = reportResult(match, "home", { home: 3, away: 2 }, after);
    expect(change.result).toEqual({
      home: 3,
      away: 2,
      status: "reported",
      by: "home",
      at: after.toISOString(),
    });
    expect(change.events).toEqual([
      { type: "result_reported", matchId: "m1", side: "home", home: 3, away: 2 },
    ]);
  });

  it("refuses scores that are not whole numbers from 0 to 99", () => {
    for (const score of [
      { home: -1, away: 0 },
      { home: 1.5, away: 0 },
      { home: 0, away: 100 },
      { home: Number.NaN, away: 1 },
    ]) {
      expect(() => reportResult(match, "home", score, after)).toThrow(
        "Upišite broj golova od 0 do 99.",
      );
    }
  });

  it("has no result for matches that were not played", () => {
    for (const status of ["draft", "postponed", "cancelled", "needs_decision"] as const) {
      expect(() => reportResult({ ...match, status }, "home", { home: 1, away: 0 }, after)).toThrow(
        "Za ovaj meč se ne upisuje rezultat.",
      );
    }
  });

  it("lets the captain who entered the score correct it until the other team answers", () => {
    const reported = {
      ...match,
      result: reportResult(match, "home", { home: 3, away: 2 }, after).result,
    };
    expect(reportResult(reported, "home", { home: 3, away: 3 }, after).result).toMatchObject({
      home: 3,
      away: 3,
    });
    expect(() => reportResult(reported, "away", { home: 1, away: 1 }, after)).toThrow(
      "Druga ekipa je već upisala rezultat; potvrdite ga ili ga osporite.",
    );
  });

  it("lets the other captain confirm or dispute the score", () => {
    const reported = {
      ...match,
      result: reportResult(match, "home", { home: 3, away: 2 }, after).result,
    };
    expect(() => answerResult(reported, "home", true, after)).toThrow(
      "Rezultat čeka potvrdu druge ekipe.",
    );

    const confirmed = answerResult(reported, "away", true, after);
    expect(confirmed.result.status).toBe("confirmed");
    expect(confirmed.events).toEqual([{ type: "result_confirmed", matchId: "m1", side: "away" }]);

    const disputed = answerResult(reported, "away", false, after);
    expect(disputed.result.status).toBe("disputed");
    expect(disputed.events).toEqual([{ type: "result_disputed", matchId: "m1", side: "away" }]);
    expect(() =>
      reportResult({ ...match, result: disputed.result }, "home", { home: 1, away: 0 }, after),
    ).toThrow("Rezultat je sporan; odlučuje menadžer.");
  });

  it("lets a score stand when the other team does not dispute it within 48 hours", () => {
    const reported = {
      ...match,
      result: reportResult(match, "home", { home: 3, away: 2 }, after).result,
    };
    const later = new Date(after.getTime() + 48 * 3_600_000);
    expect(resultState(reported, new Date(later.getTime() - 1))).toBe("reported");
    expect(finalScore(reported, new Date(later.getTime() - 1))).toBeNull();
    expect(resultState(reported, later)).toBe("confirmed");
    expect(finalScore(reported, later)).toEqual({ home: 3, away: 2 });
    expect(() => answerResult(reported, "away", false, later)).toThrow(
      "Nema rezultata koji čeka potvrdu.",
    );
  });

  it("takes the manager's score as final, also over a dispute", () => {
    const disputed = {
      ...match,
      result: {
        home: 3,
        away: 2,
        status: "disputed" as const,
        by: "home" as const,
        at: after.toISOString(),
      },
    };
    const change = setResultByManager(disputed, { home: 2, away: 2 }, after);
    expect(change.result).toEqual({
      home: 2,
      away: 2,
      status: "confirmed",
      by: "manager",
      at: after.toISOString(),
    });
    expect(change.events).toEqual([{ type: "result_set", matchId: "m1", home: 2, away: 2 }]);
    expect(finalScore({ ...match, result: change.result }, after)).toEqual({ home: 2, away: 2 });
  });

  it("registers a late cancellation as 3:0 for the other team until the manager decides otherwise", () => {
    const cancelled = { ...match, status: "late_cancelled" as const, cancelledBy: "home" as const };
    expect(finalScore(cancelled, before)).toEqual({ home: 0, away: 3 });
    expect(finalScore({ ...cancelled, cancelledBy: "away" }, before)).toEqual({ home: 3, away: 0 });
    expect(() => reportResult(cancelled, "away", { home: 0, away: 3 }, after)).toThrow(
      "Za ovaj meč se ne upisuje rezultat.",
    );
    const decided = setResultByManager(cancelled, { home: 1, away: 1 }, before);
    expect(finalScore({ ...cancelled, result: decided.result }, before)).toEqual({
      home: 1,
      away: 1,
    });
  });
});
