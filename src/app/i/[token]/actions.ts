"use server";

import { redirect } from "next/navigation";
import { leaveList, updateMyDays } from "@/application/players";
import { run, texts } from "@/server/action";
import { linkDeps } from "@/server/deps";
import type { ActionResult } from "@/ui/action-result";
import type { FormState } from "@/ui/FormDialog";

export async function updateDaysAction(
  token: string,
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const deps = await linkDeps();
  const result = await run(() => updateMyDays(deps, token, texts(form, "weekday").map(Number)));
  if (!result.ok) return { error: result.error };
  redirect(`/i/${token}`);
}

export async function leaveAction(token: string): Promise<ActionResult> {
  const deps = await linkDeps();
  const result = await run(async () => {
    await leaveList(deps, token);
    return undefined;
  });
  if (!result.ok) return result;
  redirect(`/i/${token}?odjava=1`);
}
