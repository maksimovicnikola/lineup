import { readSheet } from "read-excel-file/node";
import writeXlsxFile from "write-excel-file/node";
import type { ImportRow } from "@/domain/teams/team-import";

export type SheetResult = { ok: true; rows: ImportRow[] } | { ok: false; error: string };

type Column = keyof ImportRow;

const HEADERS: Record<Column, string[]> = {
  team: ["ekipa", "naziv ekipe", "tim", "naziv"],
  league: ["liga"],
  captain: ["kapiten", "ime kapitena", "kapiten ekipe"],
  phone: ["telefon", "broj telefona", "mobilni", "viber"],
};

const COLUMN_LABEL: Record<Column, string> = {
  team: "ekipa",
  league: "liga",
  captain: "kapiten",
  phone: "telefon",
};

const normalize = (value: unknown) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/g, "dj")
    .trim()
    .toLowerCase();

function cellText(column: Column, value: unknown): string {
  if (value === null || value === undefined) return "";
  if (column === "phone" && typeof value === "number") {
    const digits = String(Math.trunc(value));
    return digits.startsWith("381") ? `+${digits}` : digits.startsWith("6") ? `0${digits}` : digits;
  }
  return String(value).trim();
}

/** Finds the header row in the first rows of the sheet and maps every row below it. */
export function parseTeamRows(data: readonly (readonly unknown[])[]): SheetResult {
  const lookup = new Map<string, Column>();
  for (const [column, names] of Object.entries(HEADERS) as [Column, string[]][]) {
    for (const name of names) lookup.set(normalize(name), column);
  }

  let best: { index: number; columns: Partial<Record<Column, number>> } | null = null;
  for (const [index, row] of data.slice(0, 10).entries()) {
    const columns: Partial<Record<Column, number>> = {};
    row.forEach((cell, position) => {
      const column = lookup.get(normalize(cell));
      if (column && columns[column] === undefined) columns[column] = position;
    });
    if (!best || Object.keys(columns).length > Object.keys(best.columns).length) {
      best = { index, columns };
    }
  }

  const columns = best?.columns ?? {};
  const missing = (Object.keys(HEADERS) as Column[]).filter(
    (column) => columns[column] === undefined,
  );
  if (!best || missing.length > 0) {
    return {
      ok: false,
      error: `U fajlu nedostaju kolone: ${missing.map((column) => COLUMN_LABEL[column]).join(", ")}.`,
    };
  }

  const rows = data.slice(best.index + 1).map((row) => {
    const value = (column: Column) => cellText(column, row[columns[column]!]);
    return {
      team: value("team"),
      league: value("league"),
      captain: value("captain"),
      phone: value("phone"),
    };
  });
  return { ok: true, rows };
}

export async function readTeamWorkbook(file: Buffer): Promise<SheetResult> {
  try {
    const data = await readSheet(file);
    return parseTeamRows(data);
  } catch {
    return { ok: false, error: "Fajl nije Excel tabela (.xlsx)." };
  }
}

export async function teamTemplateWorkbook(): Promise<Buffer> {
  const header = ["Ekipa", "Liga", "Kapiten", "Telefon"].map((value) => ({
    value,
    fontWeight: "bold" as const,
  }));
  return writeXlsxFile([header], {
    columns: [30, 16, 24, 18].map((width) => ({ width })),
  }).toBuffer();
}
