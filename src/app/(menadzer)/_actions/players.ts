"use server";

import { addPlayer, hideComment } from "@/application/players";
import { asManager } from "@/server/action";
import { signupInput } from "@/server/form";
import type { FormState } from "@/ui/action-result";

export async function addPlayerAction(_: FormState, form: FormData): Promise<FormState> {
  const result = await asManager(({ deps, venueId }) =>
    addPlayer(deps, venueId, signupInput(form)),
  );
  if (!result.ok) return { error: result.error };
  if (!result.data.ok) return { error: Object.values(result.data.errors).join(" ") };
  return { error: null, done: true, message: `${result.data.player.name} je na listi.` };
}

export async function hideCommentAction(ratingId: string) {
  return asManager(({ deps, venueId }) => hideComment(deps, venueId, ratingId));
}
