"use server";

import {
  approveAndSend,
  moveMatch,
  postponeMatch,
  regenerateRound,
  swapOpponents,
} from "@/application/rounds";
import type { Pair } from "@/domain/scheduling/round-robin";
import type { SlotRef } from "@/domain/scheduling/slots";
import { asManager } from "@/server/action";
import type { ActionResult, Delivery } from "@/ui/action-result";

export async function postponeAction(matchId: string) {
  return asManager(({ deps, venueId }) => postponeMatch(deps, venueId, matchId));
}

/** Returns the warnings to show, e.g. a team that did not enter that slot as available. */
export async function moveMatchAction(matchId: string, slot: SlotRef) {
  return asManager(
    async ({ deps, venueId }) => (await moveMatch(deps, venueId, { matchId, slot })).warnings,
  );
}

export async function swapAction(matchId: string, otherMatchId: string, pairs: [Pair, Pair]) {
  return asManager(({ deps, venueId }) =>
    swapOpponents(deps, venueId, { matchId, otherMatchId, pairs }),
  );
}

export async function regenerateAction(roundId: string) {
  return asManager(({ deps, venueId }) => regenerateRound(deps, venueId, roundId));
}

export async function approveAndSendAction(roundId: string): Promise<ActionResult<Delivery>> {
  return asManager(
    async ({ deps, venueId }) => (await approveAndSend(deps, venueId, roundId)).delivery,
  );
}
