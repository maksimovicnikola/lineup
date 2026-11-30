"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  cancelLateMatch,
  confirmMatch,
  markPlayerFound,
  noneFits,
  proposeSlot,
  ratePlayer,
  saveAvailability,
} from "@/application/captain";
import { run, text, texts } from "@/server/action";
import { linkDeps } from "@/server/deps";
import type { ActionResult } from "@/ui/action-result";
import type { FormState } from "@/ui/FormDialog";

const home = (token: string) => `/k/${token}`;

export async function confirmAction(token: string, matchId: string): Promise<ActionResult> {
  const deps = await linkDeps();
  const result = await run(async () => {
    await confirmMatch(deps, token, matchId);
    return undefined;
  });
  if (result.ok) refresh();
  return result;
}

export async function noneFitsAction(token: string, matchId: string): Promise<ActionResult> {
  const deps = await linkDeps();
  const result = await run(async () => {
    await noneFits(deps, token, matchId);
    return undefined;
  });
  if (result.ok) refresh();
  return result;
}

/** The choice is "date|time|courtId", or "none" when no offered slot works. */
export async function proposeAction(
  token: string,
  matchId: string,
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const choice = text(form, "slot");
  if (!choice) return { error: "Izaberite termin." };
  const deps = await linkDeps();
  const result = await run(async () => {
    if (choice === "none") return noneFits(deps, token, matchId);
    const [date = "", time = "", courtId = ""] = choice.split("|");
    return proposeSlot(deps, token, matchId, { date, time, courtId });
  });
  if (!result.ok) return { error: result.error };
  redirect(home(token));
}

export async function cancelLateAction(
  token: string,
  matchId: string,
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const deps = await linkDeps();
  const result = await run(() => cancelLateMatch(deps, token, matchId, text(form, "digits")));
  if (!result.ok) return { error: result.error };
  redirect(home(token));
}

export async function saveAvailabilityAction(
  token: string,
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const deps = await linkDeps();
  const result = await run(() => saveAvailability(deps, token, texts(form, "slot")));
  if (!result.ok) return { error: result.error };
  refresh();
  return { error: null, done: true, message: "Dostupnost je sačuvana." };
}

export async function markFoundAction(
  token: string,
  matchId: string,
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const playerId = text(form, "playerId");
  if (!playerId) return { error: "Izaberite igrača koji dolazi." };
  const deps = await linkDeps();
  const result = await run(() => markPlayerFound(deps, token, matchId, playerId));
  if (!result.ok) return { error: result.error };
  redirect(home(token));
}

export async function rateAction(
  token: string,
  matchId: string,
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const score = Number(text(form, "score"));
  if (!score) return { error: "Izaberite ocenu od 1 do 5." };
  const deps = await linkDeps();
  const result = await run(() => ratePlayer(deps, token, matchId, score, text(form, "comment")));
  if (!result.ok) return { error: result.error };
  redirect(`${home(token)}/raspored`);
}
