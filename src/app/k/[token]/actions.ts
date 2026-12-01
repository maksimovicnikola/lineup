"use server";

import {
  cancelLateMatch,
  confirmMatch,
  markPlayerFound,
  noneFits,
  proposeSlot,
  ratePlayer,
  recordPlayerContact,
  saveAvailability,
} from "@/application/captain";
import { answerMatchResult, reportMatchResult } from "@/application/results";
import { isWantedPosition } from "@/domain/players/free-player";
import { parseSlotId } from "@/domain/scheduling/slots";
import { redirectOnSuccess, toFormState, viaLink } from "@/server/action";
import { numberOr, scoreInput, text, texts } from "@/server/form";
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

/** On the first visit the captain moves on to the home screen once availability is saved. */
export async function saveAvailabilityAction(
  token: string,
  firstTime: boolean,
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const result = await viaLink((deps) => saveAvailability(deps, token, texts(form, "slot")));
  if (firstTime) return redirectOnSuccess(result, home(token));
  return toFormState(result, () => "Dostupnost je sačuvana.");
}

export async function recordContactAction(
  token: string,
  matchId: string,
  playerId: string,
  position: string,
): Promise<ActionResult> {
  if (!isWantedPosition(position)) return { ok: false, error: "Nepoznata pozicija." };
  return viaLink(async (deps) => {
    await recordPlayerContact(deps, token, matchId, playerId, position);
    return undefined;
  });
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

export async function reportResultAction(
  token: string,
  matchId: string,
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const result = await viaLink((deps) => reportMatchResult(deps, token, matchId, scoreInput(form)));
  return toFormState(result, () => "Rezultat je upisan.");
}

export async function answerResultAction(
  token: string,
  matchId: string,
  agrees: boolean,
): Promise<ActionResult> {
  return viaLink(async (deps) => {
    await answerMatchResult(deps, token, matchId, agrees);
    return undefined;
  });
}
