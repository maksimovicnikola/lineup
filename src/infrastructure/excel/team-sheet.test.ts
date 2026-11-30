import writeXlsxFile from "write-excel-file/node";
import { parseTeamRows, readTeamWorkbook, teamTemplateWorkbook } from "./team-sheet";

describe("team sheet", () => {
  it("maps columns by header, in any order and with Serbian letters", () => {
    const rows = parseTeamRows([
      ["Spisak ekipa za jesen", null, null, null],
      ["Telefon", "Kapiten", "Ekipa", "Liga"],
      ["064 123 4567", "Petar M.", "Liman Kings", "Liga A"],
      [641112233, "Ivan S.", "Grbavica 021", "Liga A"],
      [null, null, null, null],
    ]);
    expect(rows).toEqual({
      ok: true,
      rows: [
        { team: "Liman Kings", league: "Liga A", captain: "Petar M.", phone: "064 123 4567" },
        { team: "Grbavica 021", league: "Liga A", captain: "Ivan S.", phone: "0641112233" },
        { team: "", league: "", captain: "", phone: "" },
      ],
    });
  });

  it("accepts header synonyms", () => {
    const rows = parseTeamRows([
      ["Naziv ekipe", "LIGA", "Ime kapitena", "Broj telefona"],
      ["Adice", "Liga B", "Miloš R.", "+381 61 909 1010"],
    ]);
    expect(rows.ok && rows.rows[0]).toEqual({
      team: "Adice",
      league: "Liga B",
      captain: "Miloš R.",
      phone: "+381 61 909 1010",
    });
  });

  it("explains which columns are missing", () => {
    expect(
      parseTeamRows([
        ["Ekipa", "Liga"],
        ["Adice", "Liga A"],
      ]),
    ).toEqual({
      ok: false,
      error: "U fajlu nedostaju kolone: kapiten, telefon.",
    });
  });

  it("reads a real .xlsx file", async () => {
    const buffer = await writeXlsxFile([
      ["ekipa", "liga", "kapiten", "telefon"],
      ["Detelinara", "Liga A", "Nikola K.", "065 777 8899"],
    ]).toBuffer();
    expect(await readTeamWorkbook(buffer)).toEqual({
      ok: true,
      rows: [{ team: "Detelinara", league: "Liga A", captain: "Nikola K.", phone: "065 777 8899" }],
    });
  });

  it("rejects a file that is not a spreadsheet", async () => {
    expect(await readTeamWorkbook(Buffer.from("nije excel"))).toEqual({
      ok: false,
      error: "Fajl nije Excel tabela (.xlsx).",
    });
  });

  it("builds a template that reads back as an empty import", async () => {
    const template = await teamTemplateWorkbook();
    expect(await readTeamWorkbook(template)).toEqual({ ok: true, rows: [] });
  });
});
