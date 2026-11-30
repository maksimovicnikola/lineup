"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { forwardProposal, markDepositUsed, remindAll, remindTeam } from "@/application/overview";
import { signupPlayer } from "@/application/players";
import { hideComment } from "@/application/players";
import {
  approveAndSend,
  moveMatch,
  postponeMatch,
  regenerateRound,
  swapOpponents,
} from "@/application/rounds";
import {
  addTeam,
  completeSetup,
  createLeague,
  importTeams,
  previewTeamImport,
  regenerateLink,
  saveCourts,
  saveSettings,
  saveSlotSettings,
  saveVenueBasics,
} from "@/application/setup";
import type { Pair } from "@/domain/scheduling/round-robin";
import type { SlotRef } from "@/domain/scheduling/slots";
import type { ImportRow, ValidatedRow } from "@/domain/teams/team-import";
import type { Weekday } from "@/domain/time/calendar";
import { DEFAULT_SETTINGS, type VenueSettings } from "@/domain/venue/venue-settings";
import { readTeamWorkbook } from "@/infrastructure/excel/team-sheet";
import { run, text, texts } from "@/server/action";
import { requireManager } from "@/server/deps";
import type { ActionResult, Delivery } from "@/ui/action-result";
import type { FormState } from "@/ui/FormDialog";

async function managed<T>(work: (ctx: Awaited<ReturnType<typeof requireManager>>) => Promise<T>) {
  const ctx = await requireManager();
  const result = await run(() => work(ctx));
  if (result.ok) refresh();
  return result;
}

export async function remindTeamAction(matchId: string, teamId: string) {
  return managed(({ deps, venueId }) => remindTeam(deps, venueId, matchId, teamId));
}

export async function remindAllAction(): Promise<ActionResult<Delivery>> {
  return managed(({ deps, venueId }) => remindAll(deps, venueId));
}

export async function forwardProposalAction(matchId: string): Promise<ActionResult<Delivery>> {
  return managed(({ deps, venueId }) => forwardProposal(deps, venueId, matchId));
}

export async function markDepositUsedAction(matchId: string) {
  return managed(({ deps, venueId }) => markDepositUsed(deps, venueId, matchId));
}

export async function postponeAction(matchId: string) {
  return managed(({ deps, venueId }) => postponeMatch(deps, venueId, matchId));
}

export async function moveMatchAction(matchId: string, slot: SlotRef) {
  return managed(async ({ deps, venueId }) => {
    const { warnings } = await moveMatch(deps, venueId, { matchId, slot });
    return warnings;
  });
}

export async function swapAction(matchId: string, otherMatchId: string, pairs: [Pair, Pair]) {
  return managed(({ deps, venueId }) =>
    swapOpponents(deps, venueId, { matchId, otherMatchId, pairs }),
  );
}

export async function regenerateAction(roundId: string) {
  return managed(({ deps, venueId }) => regenerateRound(deps, venueId, roundId));
}

export async function approveAndSendAction(roundId: string): Promise<ActionResult<Delivery>> {
  return managed(
    async ({ deps, venueId }) => (await approveAndSend(deps, venueId, roundId)).delivery,
  );
}

function legsOf(form: FormData): 1 | 2 {
  return text(form, "legs") === "2" ? 2 : 1;
}

export async function createLeagueAction(_: FormState, form: FormData): Promise<FormState> {
  const result = await managed(({ deps, venueId }) =>
    createLeague(deps, venueId, {
      name: text(form, "name"),
      legs: legsOf(form),
      startDate: text(form, "startDate"),
    }),
  );
  return result.ok
    ? { error: null, done: true, message: `${result.data.name} je napravljena.` }
    : { error: result.error };
}

function rowFrom(form: FormData): ImportRow {
  return {
    team: text(form, "team"),
    league: text(form, "league"),
    captain: text(form, "captain"),
    phone: text(form, "phone"),
  };
}

export async function addTeamAction(_: FormState, form: FormData): Promise<FormState> {
  const result = await managed(({ deps, venueId }) => addTeam(deps, venueId, rowFrom(form)));
  return result.ok
    ? { error: null, done: true, message: `${result.data.name} je dodata.` }
    : { error: result.error };
}

export type ImportPreview = {
  fileName: string;
  rows: ValidatedRow[];
  okCount: number;
  errorCount: number;
};

export async function previewImportAction(form: FormData): Promise<ActionResult<ImportPreview>> {
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0)
    return { ok: false, error: "Izaberite Excel fajl." };
  if (file.size > 2 * 1024 * 1024) return { ok: false, error: "Fajl je veći od 2 MB." };
  const sheet = await readTeamWorkbook(Buffer.from(await file.arrayBuffer()));
  if (!sheet.ok) return { ok: false, error: sheet.error };
  const { deps, venueId } = await requireManager();
  return run(async () => ({
    fileName: file.name,
    ...(await previewTeamImport(deps, venueId, sheet.rows)),
  }));
}

export async function importTeamsAction(rows: ImportRow[]) {
  return managed(async ({ deps, venueId }) => (await importTeams(deps, venueId, rows)).saved);
}

export async function regenerateLinkAction(teamId: string): Promise<ActionResult<string>> {
  return managed(({ deps, venueId }) => regenerateLink(deps, venueId, teamId));
}

export async function hideCommentAction(ratingId: string) {
  return managed(({ deps, venueId }) => hideComment(deps, venueId, ratingId));
}

function weekdaysOf(form: FormData): Weekday[] {
  return texts(form, "weekday")
    .map(Number)
    .filter((day): day is Weekday => Number.isInteger(day) && day >= 1 && day <= 7);
}

function slotSettingsOf(form: FormData) {
  return {
    weekdays: weekdaysOf(form),
    firstTime: text(form, "firstTime"),
    lastTime: text(form, "lastTime"),
    matchMinutes: Number(text(form, "matchMinutes")),
  };
}

function numberOr(value: string, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export async function saveSettingsAction(_: FormState, form: FormData): Promise<FormState> {
  const settings: VenueSettings = {
    ...slotSettingsOf(form),
    lockWeekday: numberOr(text(form, "lockWeekday"), DEFAULT_SETTINGS.lockWeekday) as Weekday,
    lockTime: text(form, "lockTime"),
    confirmWeekday: numberOr(
      text(form, "confirmWeekday"),
      DEFAULT_SETTINGS.confirmWeekday,
    ) as Weekday,
    confirmTime: text(form, "confirmTime"),
    reminderHoursBeforeDeadline: numberOr(text(form, "reminderHours"), 12),
    freeCancellationHours: numberOr(text(form, "freeCancellationHours"), 24),
    groupMessageTemplate: text(form, "groupMessageTemplate"),
  };
  const result = await managed(({ deps, venueId }) =>
    saveSettings(deps, venueId, { courts: texts(form, "court"), settings }),
  );
  return result.ok
    ? { error: null, done: true, message: "Izmene su sačuvane." }
    : { error: result.error };
}

export async function addPlayerAction(_: FormState, form: FormData): Promise<FormState> {
  const { deps, venueId } = await requireManager();
  const venue = await deps.repos.venues.get(venueId);
  if (!venue) return { error: "Balon nije pronađen." };
  const result = await run(() =>
    signupPlayer(deps, venue.slug, {
      name: text(form, "name"),
      phone: text(form, "phone"),
      position: text(form, "position"),
      weekdays: weekdaysOf(form),
      consent: text(form, "consent") === "on",
    }),
  );
  if (!result.ok) return { error: result.error };
  if (!result.data.ok) return { error: Object.values(result.data.errors).join(" ") };
  refresh();
  return { error: null, done: true, message: `${result.data.player.name} je na listi.` };
}

/* Venue setup wizard */

export async function setupBasicsAction(_: FormState, form: FormData): Promise<FormState> {
  const result = await managed(({ deps, venueId }) =>
    saveVenueBasics(deps, venueId, { name: text(form, "name"), city: text(form, "city") }),
  );
  if (!result.ok) return { error: result.error };
  redirect("/postavka?korak=courts");
}

export async function setupCourtsAction(_: FormState, form: FormData): Promise<FormState> {
  const result = await managed(({ deps, venueId }) =>
    saveCourts(deps, venueId, texts(form, "court")),
  );
  if (!result.ok) return { error: result.error };
  redirect("/postavka?korak=slots");
}

export async function setupSlotsAction(_: FormState, form: FormData): Promise<FormState> {
  const result = await managed(({ deps, venueId }) =>
    saveSlotSettings(deps, venueId, slotSettingsOf(form)),
  );
  if (!result.ok) return { error: result.error };
  redirect("/postavka?korak=leagues");
}

export async function completeSetupAction(): Promise<ActionResult> {
  const result = await managed(async ({ deps, venueId }) => {
    await completeSetup(deps, venueId);
    return undefined;
  });
  if (!result.ok) return result;
  redirect("/pregled");
}
