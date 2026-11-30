"use server";

import {
  confirmForTeams,
  forwardProposal,
  markDepositUsed,
  remindAll,
  remindTeam,
} from "@/application/overview";
import { asManager } from "@/server/action";
import type { ActionResult, Delivery } from "@/ui/action-result";

export async function remindTeamAction(
  matchId: string,
  teamId: string,
): Promise<ActionResult<Delivery>> {
  return asManager(({ deps, venueId }) => remindTeam(deps, venueId, matchId, teamId));
}

export async function remindAllAction(): Promise<ActionResult<Delivery>> {
  return asManager(({ deps, venueId }) => remindAll(deps, venueId));
}

export async function forwardProposalAction(matchId: string): Promise<ActionResult<Delivery>> {
  return asManager(({ deps, venueId }) => forwardProposal(deps, venueId, matchId));
}

export async function markDepositUsedAction(matchId: string) {
  return asManager(({ deps, venueId }) => markDepositUsed(deps, venueId, matchId));
}

export async function confirmForTeamsAction(matchId: string) {
  return asManager(({ deps, venueId }) => confirmForTeams(deps, venueId, matchId));
}
