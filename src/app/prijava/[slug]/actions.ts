"use server";

import { redirect } from "next/navigation";
import { signupPlayer } from "@/application/players";
import { run } from "@/server/action";
import { linkDeps } from "@/server/deps";
import { signupInput } from "@/server/form";

export type SignupState = { error: string | null; errors: Partial<Record<string, string>> };

export async function signupAction(
  slug: string,
  _: SignupState,
  form: FormData,
): Promise<SignupState> {
  const deps = await linkDeps();
  const result = await run(() => signupPlayer(deps, slug, signupInput(form)));
  if (!result.ok) return { error: result.error, errors: {} };
  if (!result.data.ok) return { error: null, errors: result.data.errors };
  redirect(`${new URL(result.data.link).pathname}?nova=1`);
}
