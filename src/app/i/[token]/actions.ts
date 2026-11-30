"use server";

import { leaveList, updateMyDays } from "@/application/players";
import { redirectOnSuccess, viaLink } from "@/server/action";
import { weekdays } from "@/server/form";
import type { ActionResult, FormState } from "@/ui/action-result";

export async function updateDaysAction(
  token: string,
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const result = await viaLink((deps) => updateMyDays(deps, token, weekdays(form)));
  return redirectOnSuccess(result, `/i/${token}`);
}

/** The player's screen refreshes and shows that they left the list. */
export async function leaveAction(token: string): Promise<ActionResult> {
  return viaLink(async (deps) => {
    await leaveList(deps, token);
    return undefined;
  });
}
