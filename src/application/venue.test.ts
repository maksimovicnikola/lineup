import { DEFAULT_SETTINGS } from "@/domain/venue/venue-settings";
import { addCourts } from "./testing/fixtures";
import { createTestContext } from "./testing/in-memory";
import {
  saveCourts,
  saveSettings,
  saveSlotSettings,
  saveVenueBasics,
  settingsPage,
  venueName,
} from "./venue";

describe("venue", () => {
  it("validates basics, courts and slots", async () => {
    const ctx = createTestContext();
    await expect(saveVenueBasics(ctx.deps, ctx.venue.id, { name: " ", city: "" })).rejects.toThrow(
      "Unesite naziv balona.",
    );
    await expect(saveCourts(ctx.deps, ctx.venue.id, [])).rejects.toThrow(
      "Dodajte bar jedan teren.",
    );
    await expect(
      saveSlotSettings(ctx.deps, ctx.venue.id, {
        weekdays: [],
        firstTime: "19:00",
        lastTime: "22:00",
        matchMinutes: 60,
      }),
    ).rejects.toThrow("Izaberite bar jedan dan.");
  });

  it("saves courts and rules after validation", async () => {
    const ctx = createTestContext();
    await addCourts(ctx);
    await expect(
      saveSettings(ctx.deps, ctx.venue.id, {
        courts: ["Teren 1"],
        settings: { ...DEFAULT_SETTINGS, lockWeekday: 7, lockTime: "23:00" },
      }),
    ).rejects.toThrow("Između zaključavanja i prvog meča mora da ostane bar 48 h.");

    await saveSettings(ctx.deps, ctx.venue.id, {
      courts: ["Centralni", "Mali"],
      settings: { ...DEFAULT_SETTINGS, freeCancellationHours: 12 },
    });
    expect(ctx.db.courts.map((court) => court.name)).toEqual(["Centralni", "Mali"]);
    expect(ctx.db.venues[0]!.settings.freeCancellationHours).toBe(12);
  });

  it("shows the venue with its courts and channel on the settings page", async () => {
    const ctx = createTestContext();
    await addCourts(ctx, 2);
    expect(await settingsPage(ctx.deps, ctx.venue.id)).toMatchObject({
      venueName: "Balon Liman",
      courts: ["Teren 1", "Teren 2"],
      channelLabel: "Test",
    });
    expect(await venueName(ctx.deps, ctx.venue.id)).toBe("Balon Liman");
  });
});
