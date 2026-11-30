import {
  legOf,
  legsLabel,
  roundNumberAt,
  roundToPlan,
  roundWeekStart,
  totalRounds,
} from "./season";

describe("season", () => {
  it("counts rounds for one and two legs", () => {
    expect(totalRounds(18, 1)).toBe(17);
    expect(totalRounds(7, 1)).toBe(7);
    expect(totalRounds(6, 2)).toBe(10);
    expect(totalRounds(1, 1)).toBe(0);
  });

  it("plays each round one week after the previous one", () => {
    expect(roundWeekStart("2026-12-07", 1)).toBe("2026-12-07");
    expect(roundWeekStart("2026-12-07", 3)).toBe("2026-12-21");
  });

  it("finds the round whose week contains a date, 0 before the season", () => {
    expect(roundNumberAt("2026-12-07", "2026-12-01")).toBe(0);
    expect(roundNumberAt("2026-12-07", "2026-12-07")).toBe(1);
    expect(roundNumberAt("2026-12-07", "2026-12-13")).toBe(1);
    expect(roundNumberAt("2026-12-07", "2026-12-14")).toBe(2);
  });

  it("plans the first round from this week on that is not sent yet", () => {
    const season = { seasonStart: "2026-12-07", totalRounds: 5 };
    expect(roundToPlan({ ...season, sent: new Set(), today: "2026-11-30" })).toBe(1);
    expect(roundToPlan({ ...season, sent: new Set([1]), today: "2026-12-08" })).toBe(2);
    expect(roundToPlan({ ...season, sent: new Set([2, 3]), today: "2026-12-14" })).toBe(4);
  });

  it("stays on the last round once the season is over", () => {
    const sent = new Set([1, 2, 3]);
    expect(
      roundToPlan({ seasonStart: "2026-12-07", totalRounds: 3, sent, today: "2027-03-01" }),
    ).toBe(3);
  });

  it("tells which leg a round belongs to", () => {
    expect(legOf(5, 6, 2)).toBe(0);
    expect(legOf(6, 6, 2)).toBe(1);
    expect(legOf(3, 6, 1)).toBe(0);
  });

  it("names the number of legs", () => {
    expect(legsLabel(1)).toBe("Jedan krug");
    expect(legsLabel(2)).toBe("Dva kruga");
  });
});
