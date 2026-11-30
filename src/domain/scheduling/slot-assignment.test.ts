import { availabilityKey, type SlotRef } from "./slots";
import {
  assignSlots,
  eveningHalf,
  type MatchToSchedule,
  type TeamSchedulingProfile,
} from "./slot-assignment";

describe("eveningHalf", () => {
  it("splits the evening into early and late around the middle time", () => {
    const times = ["19:00", "20:00", "21:00", "22:00"];
    expect(times.map(eveningHalf(times))).toEqual([-1, -1, 1, 1]);
    expect(eveningHalf(["19:00", "20:00", "21:00"])("20:00")).toBe(0);
  });

  it("has no halves with a single time", () => {
    expect(eveningHalf(["20:00"])("20:00")).toBe(0);
  });
});

const slot = (date: string, time: string, courtId: string): SlotRef => ({ date, time, courtId });

function team(id: string, keys: string[], history = { early: 0, late: 0 }): TeamSchedulingProfile {
  return { id, availability: new Set(keys), earlyCount: history.early, lateCount: history.late };
}

const TUE = "2026-12-08";
const WED = "2026-12-09";
const THU = "2026-12-10";

describe("assignSlots", () => {
  it("assigns each match to a slot where both teams are available", () => {
    const teams = [
      team("a", [availabilityKey(2, "21:00")]),
      team("b", [availabilityKey(2, "21:00"), availabilityKey(2, "19:00")]),
    ];
    const result = assignSlots({
      matches: [{ id: "m1", homeTeamId: "a", awayTeamId: "b" }],
      slots: [slot(TUE, "19:00", "c1"), slot(TUE, "21:00", "c1")],
      teams,
    });
    expect(result.assignments.get("m1")).toEqual(slot(TUE, "21:00", "c1"));
    expect(result.unscheduled).toEqual([]);
  });

  it("never puts two matches in the same slot", () => {
    const all = [availabilityKey(2, "19:00")];
    const result = assignSlots({
      matches: [
        { id: "m1", homeTeamId: "a", awayTeamId: "b" },
        { id: "m2", homeTeamId: "c", awayTeamId: "d" },
      ],
      slots: [slot(TUE, "19:00", "c1"), slot(TUE, "19:00", "c2")],
      teams: ["a", "b", "c", "d"].map((id) => team(id, all)),
    });
    const used = [...result.assignments.values()].map((s) => s.courtId).sort();
    expect(used).toEqual(["c1", "c2"]);
  });

  it("never schedules one team twice at the same time", () => {
    const keys = [availabilityKey(2, "19:00"), availabilityKey(2, "20:00")];
    const result = assignSlots({
      matches: [
        { id: "m1", homeTeamId: "a", awayTeamId: "b" },
        { id: "m2", homeTeamId: "a", awayTeamId: "c" },
      ],
      slots: [slot(TUE, "19:00", "c1"), slot(TUE, "19:00", "c2"), slot(TUE, "20:00", "c1")],
      teams: ["a", "b", "c"].map((id) => team(id, keys)),
    });
    const times = [...result.assignments.values()].map((s) => s.time).sort();
    expect(times).toEqual(["19:00", "20:00"]);
  });

  it("reports matches whose teams share no available slot", () => {
    const result = assignSlots({
      matches: [{ id: "m1", homeTeamId: "a", awayTeamId: "b" }],
      slots: [slot(TUE, "19:00", "c1"), slot(TUE, "20:00", "c1")],
      teams: [team("a", [availabilityKey(2, "19:00")]), team("b", [availabilityKey(2, "20:00")])],
    });
    expect(result.assignments.size).toBe(0);
    expect(result.unscheduled).toEqual(["m1"]);
  });

  it("backtracks so a flexible match yields the only slot a constrained match can use", () => {
    const tue19 = availabilityKey(2, "19:00");
    const wed19 = availabilityKey(3, "19:00");
    const result = assignSlots({
      matches: [
        { id: "flexible", homeTeamId: "a", awayTeamId: "b" },
        { id: "constrained", homeTeamId: "c", awayTeamId: "d" },
      ],
      slots: [slot(TUE, "19:00", "c1"), slot(WED, "19:00", "c1")],
      teams: [
        team("a", [tue19, wed19]),
        team("b", [tue19, wed19]),
        team("c", [tue19]),
        team("d", [tue19]),
      ],
    });
    expect(result.unscheduled).toEqual([]);
    expect(result.assignments.get("constrained")).toEqual(slot(TUE, "19:00", "c1"));
    expect(result.assignments.get("flexible")).toEqual(slot(WED, "19:00", "c1"));
  });

  it("schedules as many matches as possible when slots run out", () => {
    const all = [availabilityKey(2, "19:00")];
    const result = assignSlots({
      matches: [
        { id: "m1", homeTeamId: "a", awayTeamId: "b" },
        { id: "m2", homeTeamId: "c", awayTeamId: "d" },
      ],
      slots: [slot(TUE, "19:00", "c1")],
      teams: ["a", "b", "c", "d"].map((id) => team(id, all)),
    });
    expect(result.assignments.size).toBe(1);
    expect(result.unscheduled).toHaveLength(1);
  });

  it("prefers a late slot for a team that already played more early matches", () => {
    const keys = [availabilityKey(2, "19:00"), availabilityKey(2, "22:00")];
    const result = assignSlots({
      matches: [{ id: "m1", homeTeamId: "a", awayTeamId: "b" }],
      slots: [slot(TUE, "19:00", "c1"), slot(TUE, "22:00", "c1")],
      teams: [team("a", keys, { early: 3, late: 0 }), team("b", keys)],
    });
    expect(result.assignments.get("m1")?.time).toBe("22:00");
  });

  it("schedules a realistic round of nine matches on three courts", () => {
    const times = ["19:00", "20:00", "21:00", "22:00"];
    const days: [string, 2 | 3 | 4][] = [
      [TUE, 2],
      [WED, 3],
      [THU, 4],
    ];
    const slots = days.flatMap(([date]) =>
      times.flatMap((time) => ["c1", "c2", "c3"].map((court) => slot(date, time, court))),
    );
    const teams = Array.from({ length: 18 }, (_, index) => {
      const day = days[index % 3]?.[1] ?? 2;
      return team(`t${index}`, [
        availabilityKey(day, "20:00"),
        availabilityKey(day, "21:00"),
        availabilityKey(2, "22:00"),
      ]);
    });
    const matches: MatchToSchedule[] = Array.from({ length: 9 }, (_, index) => ({
      id: `m${index}`,
      homeTeamId: `t${index}`,
      awayTeamId: `t${index + 9}`,
    }));
    const result = assignSlots({ matches, slots, teams });
    expect(result.unscheduled).toEqual([]);
    const usedSlots = [...result.assignments.values()].map((s) => `${s.date}${s.time}${s.courtId}`);
    expect(new Set(usedSlots).size).toBe(9);
  });
});
