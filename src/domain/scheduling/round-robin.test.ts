import { pairKey, roundRobin } from "./round-robin";

const teams = (count: number) => Array.from({ length: count }, (_, index) => `t${index + 1}`);

describe("roundRobin", () => {
  it("creates n-1 rounds for an even number of teams where everyone plays once per round", () => {
    const rounds = roundRobin(teams(6));
    expect(rounds).toHaveLength(5);
    for (const round of rounds) {
      expect(round).toHaveLength(3);
      const playing = round.flatMap((pair) => [pair.home, pair.away]);
      expect(new Set(playing).size).toBe(6);
    }
  });

  it("pairs every team with every other team exactly once in a single round robin", () => {
    const rounds = roundRobin(teams(18));
    const keys = rounds.flat().map((pair) => pairKey(pair.home, pair.away));
    expect(rounds).toHaveLength(17);
    expect(keys).toHaveLength((18 * 17) / 2);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("gives one team a bye per round when the number of teams is odd", () => {
    const rounds = roundRobin(teams(5));
    expect(rounds).toHaveLength(5);
    for (const round of rounds) expect(round).toHaveLength(2);
    const keys = rounds.flat().map((pair) => pairKey(pair.home, pair.away));
    expect(new Set(keys).size).toBe(10);
  });

  it("repeats every pair with swapped home team in a double round robin", () => {
    const rounds = roundRobin(teams(4), { legs: 2 });
    expect(rounds).toHaveLength(6);
    const first = rounds[0]?.[0];
    const mirrored = rounds[3]?.[0];
    expect(mirrored).toEqual({ home: first?.away, away: first?.home });
  });

  it("balances home and away appearances", () => {
    const rounds = roundRobin(teams(6));
    const homeCounts = new Map<string, number>();
    for (const pair of rounds.flat())
      homeCounts.set(pair.home, (homeCounts.get(pair.home) ?? 0) + 1);
    for (const count of homeCounts.values()) expect(count).toBeGreaterThanOrEqual(2);
  });

  it("builds an order-independent pair key", () => {
    expect(pairKey("b", "a")).toBe(pairKey("a", "b"));
  });

  it("returns no rounds with fewer than two teams", () => {
    expect(roundRobin(["t1"])).toEqual([]);
  });
});
