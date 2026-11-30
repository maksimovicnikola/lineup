import { pairKey } from "./round-robin";
import { planRound, pairsForRound } from "./round-planner";
import { availabilityKey, type SlotRef } from "./slots";
import type { TeamSchedulingProfile } from "./slot-assignment";

const TUE = "2026-12-08";
const team = (id: string, keys: string[]): TeamSchedulingProfile => ({
  id,
  availability: new Set(keys),
  earlyCount: 0,
  lateCount: 0,
});
const slot = (time: string, courtId = "c1"): SlotRef => ({ date: TUE, time, courtId });

describe("pairsForRound", () => {
  it("uses the round robin pairing when nothing has been played out of order", () => {
    const pairs = pairsForRound({
      teamIds: ["a", "b", "c", "d"],
      roundNumber: 1,
      legs: 1,
      played: [],
    });
    expect(pairs).toHaveLength(2);
  });

  it("re-pairs teams whose scheduled pair was already played after an earlier swap", () => {
    const teamIds = ["a", "b", "c", "d"];
    const roundTwo = pairsForRound({ teamIds, roundNumber: 2, legs: 1, played: [] });
    const alreadyPlayed = roundTwo.map((pair) => pairKey(pair.home, pair.away));
    const pairs = pairsForRound({
      teamIds,
      roundNumber: 2,
      legs: 1,
      played: alreadyPlayed.slice(0, 1),
    });
    const keys = pairs.map((pair) => pairKey(pair.home, pair.away));
    expect(keys).not.toContain(alreadyPlayed[0]);
    expect(new Set(pairs.flatMap((pair) => [pair.home, pair.away])).size).toBe(pairs.length * 2);
  });

  it("returns no pairs after the season is over", () => {
    expect(pairsForRound({ teamIds: ["a", "b"], roundNumber: 2, legs: 1, played: [] })).toEqual([]);
  });
});

describe("planRound", () => {
  const all = [availabilityKey(2, "19:00"), availabilityKey(2, "20:00")];

  it("proposes a slot for every pair that has a common slot", () => {
    const plan = planRound({
      pairs: [
        { home: "a", away: "b" },
        { home: "c", away: "d" },
      ],
      teams: ["a", "b", "c", "d"].map((id) => team(id, all)),
      slots: [slot("19:00"), slot("20:00")],
      played: [],
    });
    expect(plan.matches.every((match) => match.slot !== null)).toBe(true);
    expect(plan.decisions).toEqual([]);
  });

  it("suggests swapping opponents with an unplayed pair when a pair has no common slot", () => {
    const at19 = [availabilityKey(2, "19:00")];
    const at20 = [availabilityKey(2, "20:00")];
    const plan = planRound({
      pairs: [
        { home: "a", away: "b" },
        { home: "c", away: "d" },
      ],
      teams: [team("a", at19), team("b", at20), team("c", at19), team("d", at20)],
      slots: [slot("19:00"), slot("20:00")],
      played: [],
    });
    const decision = plan.decisions[0];
    expect(decision?.pair).toEqual({ home: "a", away: "b" });
    expect(decision?.swaps[0]).toEqual([
      { home: "a", away: "c" },
      { home: "b", away: "d" },
    ]);
  });

  it("does not suggest swaps into pairs that were already played", () => {
    const at19 = [availabilityKey(2, "19:00")];
    const at20 = [availabilityKey(2, "20:00")];
    const plan = planRound({
      pairs: [
        { home: "a", away: "b" },
        { home: "c", away: "d" },
      ],
      teams: [team("a", at19), team("b", at20), team("c", at19), team("d", at20)],
      slots: [slot("19:00"), slot("20:00")],
      played: [pairKey("a", "c")],
    });
    expect(plan.decisions[0]?.swaps).toEqual([]);
  });
});
