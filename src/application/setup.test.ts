import { createLeague } from "./leagues";
import { completeSetup, getSetupState } from "./setup";
import { importTeams } from "./teams";
import { createTestContext } from "./testing/in-memory";
import { saveCourts, saveSlotSettings, saveVenueBasics } from "./venue";

function freshVenue() {
  const ctx = createTestContext();
  ctx.db.venues[0] = { ...ctx.venue, settingsSavedAt: null, setupCompleted: false };
  return ctx;
}

describe("venue setup", () => {
  it("walks through the steps in order", async () => {
    const ctx = freshVenue();
    expect((await getSetupState(ctx.deps, ctx.venue.id)).step).toBe("courts");

    await saveVenueBasics(ctx.deps, ctx.venue.id, { name: "Balon Liman", city: "Novi Sad" });
    await saveCourts(ctx.deps, ctx.venue.id, ["Teren 1", "Teren 2", "Teren 3"]);
    expect((await getSetupState(ctx.deps, ctx.venue.id)).step).toBe("slots");

    await saveSlotSettings(ctx.deps, ctx.venue.id, {
      weekdays: [2, 3, 4],
      firstTime: "19:00",
      lastTime: "22:00",
      matchMinutes: 60,
    });
    expect((await getSetupState(ctx.deps, ctx.venue.id)).step).toBe("leagues");

    await createLeague(ctx.deps, ctx.venue.id, {
      name: "Liga A",
      legs: 1,
      startDate: "2026-12-07",
    });
    expect((await getSetupState(ctx.deps, ctx.venue.id)).step).toBe("teams");

    await importTeams(ctx.deps, ctx.venue.id, [
      { team: "Liman Kings", league: "Liga A", captain: "Petar M.", phone: "064 123 4567" },
    ]);
    expect((await getSetupState(ctx.deps, ctx.venue.id)).step).toBe("done");

    await completeSetup(ctx.deps, ctx.venue.id);
    expect((await ctx.deps.repos.venues.get(ctx.venue.id))?.setupCompleted).toBe(true);
  });

  it("cannot be completed before every step is done", async () => {
    const ctx = freshVenue();
    await expect(completeSetup(ctx.deps, ctx.venue.id)).rejects.toThrow(
      "Završite sve korake pre kraja postavke.",
    );
  });

  it("suggests the coming Monday as the start of the first league", async () => {
    const ctx = createTestContext(new Date("2026-12-02T09:00:00Z"));
    expect((await getSetupState(ctx.deps, ctx.venue.id)).newLeagueStart).toBe("2026-12-07");
  });
});
