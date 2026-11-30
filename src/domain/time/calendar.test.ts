import {
  addDays,
  onWeekday,
  type Weekday,
  formatDateLong,
  formatDateShort,
  isoWeekday,
  mondayOf,
  parseTime,
  timeRange,
  zonedToInstant,
} from "./calendar";

describe("calendar", () => {
  it("returns ISO weekday where Monday is 1 and Sunday is 7", () => {
    expect(isoWeekday("2026-12-07")).toBe(1);
    expect(isoWeekday("2026-12-13")).toBe(7);
  });

  it("adds days across month boundaries", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDays("2026-12-01", -1)).toBe("2026-11-30");
  });

  it("finds the Monday of the week", () => {
    expect(mondayOf("2026-12-10")).toBe("2026-12-07");
    expect(mondayOf("2026-12-07")).toBe("2026-12-07");
    expect(mondayOf("2026-12-13")).toBe("2026-12-07");
  });

  it("builds a list of match start times", () => {
    expect(timeRange("19:00", "22:00", 60)).toEqual(["19:00", "20:00", "21:00", "22:00"]);
    expect(timeRange("19:00", "20:30", 45)).toEqual(["19:00", "19:45", "20:30"]);
  });

  it("rejects invalid times", () => {
    expect(() => parseTime("25:00")).toThrow();
    expect(parseTime("09:05")).toBe(545);
  });

  it("converts Belgrade local time to an instant, respecting DST", () => {
    expect(zonedToInstant("2026-12-08", "21:00").toISOString()).toBe("2026-12-08T20:00:00.000Z");
    expect(zonedToInstant("2026-07-08", "21:00").toISOString()).toBe("2026-07-08T19:00:00.000Z");
  });

  it("formats dates in Serbian", () => {
    expect(formatDateLong("2026-12-08")).toBe("Utorak, 8. dec");
    expect(formatDateShort("2026-12-08")).toBe("uto 8. dec");
  });
});

describe("weekday phrases", () => {
  it("says on which day, in the accusative", () => {
    expect([1, 2, 3, 4, 5, 6, 7].map((day) => onWeekday(day as Weekday))).toEqual([
      "u ponedeljak",
      "u utorak",
      "u sredu",
      "u četvrtak",
      "u petak",
      "u subotu",
      "u nedelju",
    ]);
  });
});
