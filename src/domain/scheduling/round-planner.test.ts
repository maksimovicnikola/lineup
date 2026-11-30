import { pairKey } from "./round-robin";
import { feasibleSwaps, pairsForRound, schedulePairs } from "./round-planner";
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
      played: new Set(),
    });
    expect(pairs).toHaveLength(2);
  });

  it("re-pairs teams whose scheduled pair was already played after an earlier swap", () => {
    const teamIds = ["a", "b", "c", "d"];
    const roundTwo = pairsForRound({ teamIds, roundNumber: 2, legs: 1, played: new Set() });
    const alreadyPlayed = roundTwo.map((pair) => pairKey(pair.home, pair.away));
    const pairs = pairsForRound({
      teamIds,
      roundNumber: 2,
      legs: 1,
      played: new Set(alreadyPlayed.slice(0, 1)),
    });
    const keys = pairs.map((pair) => pairKey(pair.home, pair.away));
    expect(keys).not.toContain(alreadyPlayed[0]);
    expect(new Set(pairs.flatMap((pair) => [pair.home, pair.away])).size).toBe(pairs.length * 2);
  });

  it("returns no pairs after the season is over", () => {
    expect(
      pairsForRound({ teamIds: ["a", "b"], roundNumber: 2, legs: 1, played: new Set() }),
    ).toEqual([]);
  });
});

const at19 = [availabilityKey(2, "19:00")];
const at20 = [availabilityKey(2, "20:00")];

describe("schedulePairs", () => {
  it("gives every pair a slot when its teams share one", () => {
    const all = [...at19, ...at20];
    const planned = schedulePairs(
      [
        { home: "a", away: "b" },
        { home: "c", away: "d" },
      ],
      [slot("19:00"), slot("20:00")],
      ["a", "b", "c", "d"].map((id) => team(id, all)),
    );
    expect(planned.map((match) => match.slot?.time).sort()).toEqual(["19:00", "20:00"]);
  });

  it("leaves a pair without a slot when its teams share none", () => {
    const planned = schedulePairs(
      [{ home: "a", away: "b" }],
      [slot("19:00"), slot("20:00")],
      [team("a", at19), team("b", at20)],
    );
    expect(planned).toEqual([{ home: "a", away: "b", slot: null }]);
  });
});

describe("feasibleSwaps", () => {
  const teams = [team("a", at19), team("b", at20), team("c", at19), team("d", at20)];
  const week = [slot("19:00"), slot("20:00"), slot("19:00", "c2"), slot("20:00", "c2")];
  const swapInput = {
    pair: { home: "a", away: "b" },
    others: [{ home: "c", away: "d", slot: null }],
    teams,
    played: new Set<string>(),
    weekSlots: week,
    freeSlots: week,
  };

  it("swaps opponents with another pair so both new pairs get a free slot", () => {
    expect(feasibleSwaps(swapInput).map((swap) => swap.pairs)).toEqual([
      [
        { home: "a", away: "c" },
        { home: "b", away: "d" },
      ],
    ]);
  });

  it("skips pairs that already met in this leg", () => {
    expect(feasibleSwaps({ ...swapInput, played: new Set([pairKey("a", "c")]) })).toEqual([]);
  });

  it("skips swaps that do not fit into the free slots", () => {
    expect(feasibleSwaps({ ...swapInput, freeSlots: [slot("20:00")] })).toEqual([]);
  });

  it("counts the slot the other pair gives up", () => {
    const others = [{ home: "c", away: "d", slot: slot("19:00") }];
    const swaps = feasibleSwaps({ ...swapInput, others, freeSlots: [slot("20:00")] });
    expect(swaps).toHaveLength(1);
    expect(swaps[0]?.other).toBe(others[0]);
  });
});
