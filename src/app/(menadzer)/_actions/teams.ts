"use server";

import { addTeam, importTeams, previewTeamImport, regenerateLink } from "@/application/teams";
import type { ImportRow, ValidatedRow } from "@/domain/teams/team-import";
import { readTeamWorkbook } from "@/infrastructure/excel/team-sheet";
import { asManager, run, toFormState } from "@/server/action";
import { requireManager } from "@/server/auth";
import { text } from "@/server/form";
import type { ActionResult, FormState } from "@/ui/action-result";

const MAX_FILE_BYTES = 2 * 1024 * 1024;

export async function addTeamAction(_: FormState, form: FormData): Promise<FormState> {
  const row: ImportRow = {
    team: text(form, "team"),
    league: text(form, "league"),
    captain: text(form, "captain"),
    phone: text(form, "phone"),
  };
  const result = await asManager(({ deps, venueId }) => addTeam(deps, venueId, row));
  return toFormState(result, (team) => `${team.name} je dodata.`);
}

export type ImportPreview = {
  fileName: string;
  rows: ValidatedRow[];
  okCount: number;
  errorCount: number;
};

export async function previewImportAction(form: FormData): Promise<ActionResult<ImportPreview>> {
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Izaberite Excel fajl." };
  }
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: "Fajl je veći od 2 MB." };
  const sheet = await readTeamWorkbook(Buffer.from(await file.arrayBuffer()));
  if (!sheet.ok) return { ok: false, error: sheet.error };
  const { deps, venueId } = await requireManager();
  return run(async () => ({
    fileName: file.name,
    ...(await previewTeamImport(deps, venueId, sheet.rows)),
  }));
}

export async function importTeamsAction(rows: ImportRow[]) {
  return asManager(async ({ deps, venueId }) => (await importTeams(deps, venueId, rows)).saved);
}

export async function regenerateLinkAction(teamId: string): Promise<ActionResult<string>> {
  return asManager(({ deps, venueId }) => regenerateLink(deps, venueId, teamId));
}
