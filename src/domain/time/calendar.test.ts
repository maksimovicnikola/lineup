import {
  addDays,
  onWeekday,
  type Weekday,
  formatDateLong,
  formatDateShort,
  formatDayMonthShort,
  isWeekday,
  isoWeekday,
  localDateTimeOf,
  mondayOf,
  parseTime,
  sortWeekdays,
  timeRange,
  upcomingMonday,
  weekdayGenitive,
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

  it("reads an instant on the Belgrade wall clock", () => {
    expect(localDateTimeOf(new Date("2026-12-08T07:00:00Z"))).toEqual({
      date: "2026-12-08",
      time: "08:00",
    });
    expect(localDateTimeOf(new Date("2026-07-08T22:30:00Z"))).toEqual({
      date: "2026-07-09",
      time: "00:30",
    });
  });

  it("formats dates in Serbian", () => {
    expect(formatDateLong("2026-12-08")).toBe("Utorak, 8. dec");
    expect(formatDateShort("2026-12-08")).toBe("uto 8. dec");
    expect(formatDayMonthShort("2026-12-08")).toBe("8. dec");
  });

  it("finds the Monday a new league can start on: today if it is Monday, else next week", () => {
    expect(upcomingMonday("2026-11-30")).toBe("2026-11-30");
    expect(upcomingMonday("2026-12-01")).toBe("2026-12-07");
    expect(upcomingMonday("2026-12-06")).toBe("2026-12-07");
  });
});

describe("weekdays", () => {
  it("accepts only whole numbers from 1 to 7", () => {
    expect([1, 7].every(isWeekday)).toBe(true);
    expect([0, 8, 2.5, Number.NaN].some(isWeekday)).toBe(false);
  });

  it("sorts weekdays without changing the input", () => {
    const days: Weekday[] = [4, 2, 3];
    expect(sortWeekdays(days)).toEqual([2, 3, 4]);
    expect(days).toEqual([4, 2, 3]);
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

  it("says until which day, in the genitive", () => {
    expect(weekdayGenitive(1)).toBe("ponedeljka");
    expect(weekdayGenitive(6)).toBe("subote");
  });
});
