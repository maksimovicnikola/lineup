import { createLeague } from "./leagues";
import { addTeam, importTeams, listTeams, previewTeamImport, regenerateLink } from "./teams";
import { addCourts, addLeague } from "./testing/fixtures";
import { createTestContext } from "./testing/in-memory";

const ROWS = [
  { team: "Liman Kings", league: "Liga A", captain: "Petar M.", phone: "064 123 4567" },
  { team: "Telep FC", league: "Liga A", captain: "", phone: "" },
  { team: "Adice", league: "Liga A", captain: "Miloš R.", phone: "064 123 4567" },
  { team: "Novo Naselje", league: "Liga A", captain: "Stefan V.", phone: "062 333 4455" },
];

async function withLeague() {
  const ctx = createTestContext();
  await createLeague(ctx.deps, ctx.venue.id, { name: "Liga A", legs: 1, startDate: "2026-12-07" });
  return ctx;
}

describe("teams and captains", () => {
  it("previews an import and saves only valid rows", async () => {
    const ctx = await withLeague();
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
    const ctx = await withLeague();
    await addTeam(ctx.deps, ctx.venue.id, ROWS[0]!);
    await expect(
      addTeam(ctx.deps, ctx.venue.id, { ...ROWS[3]!, phone: "064 123 4567" }),
    ).rejects.toThrow("Isti telefon kao Liman Kings");
  });

  it("lists teams with availability and personal links, filtered", async () => {
    const ctx = createTestContext();
    await addCourts(ctx);
    const { league, teams } = await addLeague(ctx, { teams: 3 });
    await addLeague(ctx, { name: "Liga B", teams: 2, availability: () => [] });

    const first = await listTeams(ctx.deps, ctx.venue.id, {});
    expect(first).toMatchObject({ leagueId: league.id, total: 3 });
    const all = await listTeams(ctx.deps, ctx.venue.id, { league: "all" });
    expect(all.rows).toHaveLength(5);
    expect(all.leagueId).toBeNull();
    const missing = await listTeams(ctx.deps, ctx.venue.id, {
      league: "all",
      availability: "missing",
    });
    expect(missing.rows.map((row) => row.leagueName)).toEqual(["Liga B", "Liga B"]);
    const search = await listTeams(ctx.deps, ctx.venue.id, { league: "all", search: "EKIPA 2" });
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
