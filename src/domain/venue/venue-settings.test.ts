import { DEFAULT_SETTINGS, roundDeadlines, validateSettings } from "./venue-settings";

describe("venue settings", () => {
  it("accepts the defaults", () => {
    expect(validateSettings(DEFAULT_SETTINGS)).toEqual([]);
  });

  it("computes the availability lock (week before) and the confirmation deadline for a round", () => {
    const deadlines = roundDeadlines("2026-12-07", DEFAULT_SETTINGS);
    expect(deadlines.lockAt.toISOString()).toBe("2026-11-29T23:00:00.000Z");
    expect(deadlines.confirmBy.toISOString()).toBe("2026-12-07T19:00:00.000Z");
    expect(deadlines.confirmDeadline).toEqual({ date: "2026-12-07", time: "20:00" });
  });

  it("puts the second deadline the set number of hours after the confirmation deadline", () => {
    const deadlines = roundDeadlines("2026-12-07", DEFAULT_SETTINGS);
    expect(deadlines.escalateAt.toISOString()).toBe("2026-12-08T07:00:00.000Z");
    expect(deadlines.escalateDeadline).toEqual({ date: "2026-12-08", time: "08:00" });
    expect(deadlines.lockDeadline).toEqual({ date: "2026-11-30", time: "00:00" });
  });

  it("requires the second deadline between 1 and 72 hours and before the first match", () => {
    expect(validateSettings({ ...DEFAULT_SETTINGS, escalationHours: 0 })).toContain(
      "Drugi rok mora biti 1 do 72 sata posle roka za potvrdu.",
    );
    expect(validateSettings({ ...DEFAULT_SETTINGS, escalationHours: 24 })).toContain(
      "Drugi rok mora biti pre prvog meča u kolu.",
    );
  });

  it("requires at least 48 hours between the lock and the first match", () => {
    const errors = validateSettings({
      ...DEFAULT_SETTINGS,
      lockWeekday: 7,
      lockTime: "23:00",
      weekdays: [1],
    });
    expect(errors).toContain("Između zaključavanja i prvog meča mora da ostane bar 48 h.");
  });

  it("requires the confirmation deadline before the first match of the week", () => {
    const errors = validateSettings({ ...DEFAULT_SETTINGS, confirmWeekday: 3 });
    expect(errors).toContain("Rok za potvrdu mora biti pre prvog meča u kolu.");
  });

  it("validates times and match length", () => {
    expect(
      validateSettings({ ...DEFAULT_SETTINGS, firstTime: "23:00", lastTime: "19:00" }),
    ).toContain("Poslednji termin mora biti posle prvog.");
    expect(validateSettings({ ...DEFAULT_SETTINGS, matchMinutes: 10 })).toContain(
      "Trajanje meča mora biti između 30 i 180 minuta.",
    );
    expect(validateSettings({ ...DEFAULT_SETTINGS, weekdays: [] })).toContain(
      "Izaberite bar jedan dan.",
    );
  });
});
