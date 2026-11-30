import { validateTeamImport, type ImportRow } from "./team-import";

const leagues = [
  { id: "la", name: "Liga A" },
  { id: "lb", name: "Liga B" },
];

const row = (team: string, league: string, captain: string, phone: string): ImportRow => ({
  team,
  league,
  captain,
  phone,
});

describe("validateTeamImport", () => {
  it("accepts valid rows and normalizes them", () => {
    const result = validateTeamImport([row("Liman Kings", "liga a", "Petar M.", "064 123 4567")], {
      leagues,
      existingTeams: [],
    });
    expect(result.rows[0]).toEqual({
      line: 1,
      input: row("Liman Kings", "liga a", "Petar M.", "064 123 4567"),
      status: "ok",
      team: {
        name: "Liman Kings",
        leagueId: "la",
        captainName: "Petar M.",
        phone: "+381641234567",
      },
      errors: [],
    });
    expect(result.okCount).toBe(1);
    expect(result.errorCount).toBe(0);
  });

  it("flags a team without a captain", () => {
    const result = validateTeamImport([row("Telep FC", "Liga A", "", "")], {
      leagues,
      existingTeams: [],
    });
    expect(result.rows[0]?.errors).toContain("Nema kapitena");
  });

  it("flags the same phone used by two teams and names the first team", () => {
    const result = validateTeamImport(
      [
        row("Liman Kings", "Liga A", "Petar M.", "064 123 4567"),
        row("Adice", "Liga A", "Miloš R.", "0641234567"),
      ],
      { leagues, existingTeams: [] },
    );
    expect(result.rows[1]?.errors).toEqual(["Isti telefon kao Liman Kings"]);
    expect(result.rows[0]?.status).toBe("ok");
  });

  it("flags unknown leagues, invalid phones and duplicate team names", () => {
    const result = validateTeamImport(
      [
        row("Klisa", "Liga Z", "Ana", "064 111 2222"),
        row("Podbara", "Liga A", "Ivan", "12345"),
        row("Satelit", "Liga A", "Jovan", "064 333 4444"),
      ],
      { leagues, existingTeams: [{ name: "satelit", leagueId: "la", phone: "+381600000000" }] },
    );
    expect(result.rows[0]?.errors).toEqual(["Nepoznata liga: Liga Z"]);
    expect(result.rows[1]?.errors).toEqual(["Neispravan telefon"]);
    expect(result.rows[2]?.errors).toEqual(["Ekipa već postoji u ligi"]);
    expect(result.errorCount).toBe(3);
  });

  it("skips completely empty rows", () => {
    const result = validateTeamImport([row("", "", "", "")], { leagues, existingTeams: [] });
    expect(result.rows).toEqual([]);
  });
});
