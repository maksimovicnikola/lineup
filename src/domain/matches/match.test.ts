import {
  acceptByCaptain,
  alternativeSlots,
  cancellationPolicy,
  cancelLate,
  confirmOnBehalf,
  countsAsPlayed,
  escalateToManager,
  holdsSlot,
  matchEnd,
  otherSide,
  postpone,
  proposeNewSlot,
  rescheduleByManager,
  sideOf,
  teamOn,
  type Match,
  type MatchStatus,
} from "./match";

const slot = { date: "2026-12-08", time: "21:00", courtId: "c2" };
const base: Match = {
  id: "m1",
  leagueId: "la",
  roundId: "r5",
  homeTeamId: "det",
  awayTeamId: "tel",
  slot,
  status: "pending",
  confirmedHome: false,
  confirmedAway: false,
  proposedSlot: null,
  proposedBy: null,
  cancelledBy: null,
};

const at = (iso: string) => new Date(iso);

describe("match", () => {
  it("knows which side a team is on", () => {
    expect(sideOf(base, "det")).toBe("home");
    expect(sideOf(base, "tel")).toBe("away");
    expect(() => sideOf(base, "x")).toThrow();
  });

  it("names the other side and the team on each side", () => {
    expect(otherSide("home")).toBe("away");
    expect(otherSide("away")).toBe("home");
    expect(teamOn(base, "home")).toBe("det");
    expect(teamOn(base, otherSide("home"))).toBe("tel");
  });

  it("knows which statuses hold a slot and which mean the pair has met", () => {
    const statuses: MatchStatus[] = [
      "draft",
      "pending",
      "confirmed",
      "reschedule_proposed",
      "needs_decision",
      "late_cancelled",
      "cancelled",
      "postponed",
    ];
    const holding = ["draft", "pending", "confirmed", "reschedule_proposed", "needs_decision"];
    expect(statuses.filter(holdsSlot)).toEqual(holding);
    expect(statuses.filter(countsAsPlayed)).toEqual([...holding, "late_cancelled"]);
  });

  it("ends the match after its length", () => {
    expect(matchEnd(slot, 60).toISOString()).toBe("2026-12-08T21:00:00.000Z");
  });

  it("frees the slot and records the postponement", () => {
    const change = postpone(base);
    expect(change.match).toMatchObject({ status: "postponed", slot: null });
    expect(change.events).toEqual([{ type: "match_postponed", matchId: "m1" }]);
    expect(() => postpone({ ...base, status: "confirmed" })).toThrow();
    expect(() => postpone({ ...base, status: "late_cancelled" })).toThrow();
  });

  it("confirms the match once both captains confirm", () => {
    const first = acceptByCaptain(base, "home");
    expect(first.match.status).toBe("pending");
    expect(first.events).toEqual([
      { type: "match_confirmed_by_team", matchId: "m1", side: "home" },
    ]);
    const second = acceptByCaptain(first.match, "away");
    expect(second.match.status).toBe("confirmed");
    expect(second.events.map((event) => event.type)).toEqual([
      "match_confirmed_by_team",
      "match_confirmed",
    ]);
  });

  it("is idempotent when a captain confirms twice", () => {
    const once = acceptByCaptain(base, "home").match;
    expect(acceptByCaptain(once, "home").events).toEqual([]);
  });

  it("lets cancellation be free more than 24 hours before the match", () => {
    expect(cancellationPolicy(base, at("2026-12-07T19:00:00Z"), 24)).toBe("free");
    expect(cancellationPolicy(base, at("2026-12-07T21:00:00Z"), 24)).toBe("late");
    expect(cancellationPolicy(base, at("2026-12-08T21:00:00Z"), 24)).toBe("closed");
  });

  it("proposes a new slot that the other captain must confirm", () => {
    const newSlot = { date: "2026-12-09", time: "22:00", courtId: "c1" };
    const result = proposeNewSlot(base, "home", newSlot, at("2026-12-06T12:00:00Z"), 24);
    expect(result.match).toMatchObject({
      status: "reschedule_proposed",
      proposedSlot: newSlot,
      proposedBy: "home",
      confirmedHome: true,
      confirmedAway: false,
    });
    expect(result.events).toEqual([
      { type: "new_slot_proposed", matchId: "m1", side: "home", slot: newSlot },
    ]);
    const accepted = acceptByCaptain(result.match, "away");
    expect(accepted.match).toMatchObject({
      status: "confirmed",
      slot: newSlot,
      proposedSlot: null,
    });
  });

  it("refuses a free reschedule within 24 hours of the match", () => {
    const newSlot = { date: "2026-12-09", time: "22:00", courtId: "c1" };
    expect(() => proposeNewSlot(base, "home", newSlot, at("2026-12-08T10:00:00Z"), 24)).toThrow(
      "Do meča je manje od 24 h",
    );
  });

  it("sends the match to the manager when no alternative fits", () => {
    const result = escalateToManager(base, "away");
    expect(result.match.status).toBe("needs_decision");
    expect(result.events).toEqual([
      { type: "manager_decision_needed", matchId: "m1", side: "away" },
    ]);
  });

  it("lets the manager confirm for every captain who has not answered", () => {
    const result = confirmOnBehalf({ ...base, confirmedHome: true });
    expect(result.match).toMatchObject({ status: "confirmed", confirmedAway: true });
    expect(result.events).toEqual([
      { type: "match_confirmed_by_team", matchId: "m1", side: "away" },
      { type: "match_confirmed", matchId: "m1" },
    ]);
  });

  it("accepts an open proposal when the manager confirms for the other captain", () => {
    const proposed = { date: "2026-12-09", time: "20:00", courtId: "c1" };
    const pending = proposeNewSlot(base, "home", proposed, at("2026-12-05T10:00:00Z"), 24).match;
    const result = confirmOnBehalf(pending);
    expect(result.match).toMatchObject({ status: "confirmed", slot: proposed, proposedSlot: null });
  });

  it("only confirms matches that are waiting for an answer", () => {
    expect(() => confirmOnBehalf({ ...base, status: "needs_decision" })).toThrow(
      "Meč ne čeka potvrdu.",
    );
  });

  it("requires the last three digits of the captain's phone for a late cancellation", () => {
    const now = at("2026-12-08T03:00:00Z");
    expect(() => cancelLate(base, "away", "000", "+381642223344", now, 24)).toThrow(
      "Poslednje 3 cifre telefona se ne poklapaju",
    );
    expect(() => cancelLate(base, "away", "344", "+381642223344", now, 12)).toThrow(
      "Do meča je više od 12 h; izaberite drugi termin.",
    );
    const result = cancelLate(base, "away", "344", "+381642223344", now, 24);
    expect(result.match).toMatchObject({ status: "late_cancelled", cancelledBy: "away" });
    expect(result.events).toEqual([{ type: "late_cancellation", matchId: "m1", side: "away" }]);
  });

  it("lets the manager set a new slot, which both captains confirm again", () => {
    const confirmed = { ...base, status: "needs_decision" as const, confirmedHome: true };
    const newSlot = { date: "2026-12-10", time: "20:00", courtId: "c3" };
    const result = rescheduleByManager(confirmed, newSlot);
    expect(result.match).toMatchObject({
      status: "pending",
      slot: newSlot,
      confirmedHome: false,
      confirmedAway: false,
    });
  });
});

describe("alternativeSlots", () => {
  const free = (date: string, time: string, courtId: string) => ({ date, time, courtId });

  it("offers only free future slots where both teams are available", () => {
    const options = alternativeSlots(
      base,
      [
        free("2026-12-08", "21:00", "c2"),
        free("2026-12-09", "22:00", "c1"),
        free("2026-12-09", "20:00", "c1"),
        free("2026-12-10", "22:00", "c2"),
        free("2026-12-05", "22:00", "c2"),
      ],
      [free("2026-12-09", "20:00", "c1")],
      (teamId, candidate) => !(teamId === "tel" && candidate.date === "2026-12-10"),
      new Date("2026-12-06T12:00:00Z"),
    );
    expect(options).toEqual([free("2026-12-09", "22:00", "c1")]);
  });
});
