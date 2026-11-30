"use server";

import {
  cancelLateMatch,
  confirmMatch,
  markPlayerFound,
  noneFits,
  proposeSlot,
  ratePlayer,
  saveAvailability,
} from "@/application/captain";
import { parseSlotId } from "@/domain/scheduling/slots";
import { redirectOnSuccess, toFormState, viaLink } from "@/server/action";
import { numberOr, text, texts } from "@/server/form";
import type { ActionResult, FormState } from "@/ui/action-result";

/** The value of the "no slot fits" choice in the new slot form. */
const NONE_FITS = "none";

const home = (token: string) => `/k/${token}`;

export async function confirmAction(token: string, matchId: string): Promise<ActionResult> {
  return viaLink(async (deps) => {
    await confirmMatch(deps, token, matchId);
    return undefined;
  });
}

export async function noneFitsAction(token: string, matchId: string): Promise<ActionResult> {
  return viaLink(async (deps) => {
    await noneFits(deps, token, matchId);
    return undefined;
  });
}

export async function proposeAction(
  token: string,
  matchId: string,
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const choice = text(form, "slot");
  if (!choice) return { error: "Izaberite termin." };
  const slot = choice === NONE_FITS ? null : parseSlotId(choice);
  if (choice !== NONE_FITS && !slot) return { error: "Taj termin više nije slobodan." };
  const result = await viaLink((deps) =>
    slot ? proposeSlot(deps, token, matchId, slot) : noneFits(deps, token, matchId),
  );
  return redirectOnSuccess(result, home(token));
}

export async function cancelLateAction(
  token: string,
  matchId: string,
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const result = await viaLink((deps) =>
    cancelLateMatch(deps, token, matchId, text(form, "digits")),
  );
  return redirectOnSuccess(result, home(token));
}

export async function saveAvailabilityAction(
  token: string,
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const result = await viaLink((deps) => saveAvailability(deps, token, texts(form, "slot")));
  return toFormState(result, () => "Dostupnost je sačuvana.");
}

export async function markFoundAction(
  token: string,
  matchId: string,
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const playerId = text(form, "playerId");
  if (!playerId) return { error: "Izaberite igrača koji dolazi." };
  const result = await viaLink((deps) => markPlayerFound(deps, token, matchId, playerId));
  return redirectOnSuccess(result, home(token));
}

export async function rateAction(
  token: string,
  matchId: string,
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const score = numberOr(form, "score", 0);
  if (!score) return { error: "Izaberite ocenu od 1 do 5." };
  const result = await viaLink((deps) =>
    ratePlayer(deps, token, matchId, score, text(form, "comment")),
  );
  return redirectOnSuccess(result, `${home(token)}/raspored`);
}
