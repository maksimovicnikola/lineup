import { DEFAULT_SETTINGS } from "@/domain/venue/venue-settings";
import {
  addTeam,
  completeSetup,
  createLeague,
  getSetupState,
  importTeams,
  listTeams,
  previewTeamImport,
  regenerateLink,
  saveCourts,
  saveSettings,
  saveSlotSettings,
  saveVenueBasics,
} from "./setup";
import { addCourts, addLeague } from "./testing/fixtures";
import { createTestContext } from "./testing/in-memory";

function freshVenue() {
  const ctx = createTestContext();
  ctx.db.venues[0] = { ...ctx.venue, settingsSavedAt: null, setupCompleted: false };
  return ctx;
}

const ROWS = [
  { team: "Liman Kings", league: "Liga A", captain: "Petar M.", phone: "064 123 4567" },
  { team: "Telep FC", league: "Liga A", captain: "", phone: "" },
  { team: "Adice", league: "Liga A", captain: "Miloš R.", phone: "064 123 4567" },
  { team: "Novo Naselje", league: "Liga A", captain: "Stefan V.", phone: "062 333 4455" },
];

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

    await importTeams(ctx.deps, ctx.venue.id, ROWS);
    expect((await getSetupState(ctx.deps, ctx.venue.id)).step).toBe("done");

    await completeSetup(ctx.deps, ctx.venue.id);
    expect((await ctx.deps.repos.venues.get(ctx.venue.id))?.setupCompleted).toBe(true);
  });

  it("validates basics, courts and slots", async () => {
    const ctx = freshVenue();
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

  it("creates a league that starts on a Monday", async () => {
    const ctx = freshVenue();
    await expect(
      createLeague(ctx.deps, ctx.venue.id, { name: "Liga A", legs: 1, startDate: "2026-12-08" }),
    ).rejects.toThrow("Prvo kolo počinje u ponedeljak.");
    const league = await createLeague(ctx.deps, ctx.venue.id, {
      name: " Liga A ",
      legs: 2,
      startDate: "2026-12-07",
    });
    expect(league).toMatchObject({ name: "Liga A", legs: 2 });
    await expect(
      createLeague(ctx.deps, ctx.venue.id, { name: "Liga A", legs: 1, startDate: "2026-12-07" }),
    ).rejects.toThrow("Liga sa tim nazivom već postoji.");
  });

  it("previews an import and saves only valid rows", async () => {
    const ctx = freshVenue();
    await createLeague(ctx.deps, ctx.venue.id, {
      name: "Liga A",
      legs: 1,
      startDate: "2026-12-07",
    });
    const preview = await previewTeamImport(ctx.deps, ctx.venue.id, ROWS);
    expect([preview.okCount, preview.errorCount]).toEqual([2, 2]);
    expect(ctx.db.teams).toHaveLength(0);

    const result = await importTeams(ctx.deps, ctx.venue.id, ROWS);
    expect(result.saved).toBe(2);
    expect(ctx.db.teams.map((team) => team.name)).toEqual(["Liman Kings", "Novo Naselje"]);

    const again = await previewTeamImport(ctx.deps, ctx.venue.id, ROWS.slice(0, 1));
    expect(again.rows[0]!.errors).toContain("Ekipa već postoji u ligi");
  });

  it("adds a single team and rejects a phone already used by another captain", async () => {
    const ctx = freshVenue();
    await createLeague(ctx.deps, ctx.venue.id, {
      name: "Liga A",
      legs: 1,
      startDate: "2026-12-07",
    });
    await addTeam(ctx.deps, ctx.venue.id, ROWS[0]!);
    await expect(
      addTeam(ctx.deps, ctx.venue.id, { ...ROWS[3]!, phone: "064 123 4567" }),
    ).rejects.toThrow("Isti telefon kao Liman Kings");
  });
});

describe("teams and captains", () => {
  it("lists teams with availability and personal links, filtered", async () => {
    const ctx = createTestContext();
    await addCourts(ctx);
    const { teams } = await addLeague(ctx, { teams: 3 });
    await addLeague(ctx, { name: "Liga B", teams: 2, availability: () => [] });

    const all = await listTeams(ctx.deps, ctx.venue.id, {});
    expect(all.rows).toHaveLength(5);
    const missing = await listTeams(ctx.deps, ctx.venue.id, { availability: "missing" });
    expect(missing.rows.map((row) => row.leagueName)).toEqual(["Liga B", "Liga B"]);
    const search = await listTeams(ctx.deps, ctx.venue.id, { search: "ekipa 2" });
    expect(search.rows).toHaveLength(2);
    expect(all.rows[0]).toMatchObject({
      name: teams[0]!.name,
      phone: "064 100 0000",
      availabilityEntered: true,
      link: `https://lineup.test/k/captain:${teams[0]!.id}:1`,
    });
  });

  it("replaces a captain link so the old one stops working", async () => {
    const ctx = createTestContext();
    const { teams } = await addLeague(ctx, { teams: 2 });
    const link = await regenerateLink(ctx.deps, ctx.venue.id, teams[0]!.id);
    expect(link).toBe(`https://lineup.test/k/captain:${teams[0]!.id}:2`);
  });
});

describe("settings", () => {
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
});
