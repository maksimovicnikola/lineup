import { DEFAULT_SETTINGS, roundDeadlines, validateSettings } from "./venue-settings";

describe("venue settings", () => {
  it("accepts the defaults", () => {
    expect(validateSettings(DEFAULT_SETTINGS)).toEqual([]);
  });

  it("computes the availability lock (week before) and the confirmation deadline for a round", () => {
    const deadlines = roundDeadlines("2026-12-07", DEFAULT_SETTINGS);
    expect(deadlines.lockAt.toISOString()).toBe("2026-11-29T23:00:00.000Z");
    expect(deadlines.confirmBy.toISOString()).toBe("2026-12-07T19:00:00.000Z");
    expect(deadlines.confirmByDate).toBe("2026-12-07");
    expect(deadlines.confirmByTime).toBe("20:00");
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
