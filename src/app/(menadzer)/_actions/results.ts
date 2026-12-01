"use server";

import { setMatchResult } from "@/application/results";
import { asManager, toFormState } from "@/server/action";
import { scoreInput } from "@/server/form";
import type { FormState } from "@/ui/action-result";

export async function setResultAction(
  matchId: string,
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const result = await asManager(({ deps, venueId }) =>
    setMatchResult(deps, venueId, matchId, scoreInput(form)),
  );
  return toFormState(result, () => "Rezultat je upisan.");
}
