import "server-only";
import { refresh } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { AppError } from "@/application/errors";
import type { Deps } from "@/application/ports";
import { MatchRuleError } from "@/domain/matches/match";
import type { ActionResult, FormState } from "@/ui/action-result";
import { requireManager, type ManagerContext } from "./auth";
import { linkDeps } from "./deps";

const GENERIC = "Nešto nije u redu. Pokušajte ponovo.";

/** Runs a use case for a Server Action and turns rule errors into a message for the user. */
export async function run<T>(work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AppError || error instanceof MatchRuleError) {
      return { ok: false, error: error.message };
    }
    console.error(error);
    return { ok: false, error: GENERIC };
  }
}

function refreshOnSuccess<T>(result: ActionResult<T>): ActionResult<T> {
  if (result.ok) refresh();
  return result;
}

/** A use case of the signed-in manager; the screen refreshes when it succeeds. */
export async function asManager<T>(
  work: (manager: ManagerContext) => Promise<T>,
): Promise<ActionResult<T>> {
  const manager = await requireManager();
  return refreshOnSuccess(await run(() => work(manager)));
}

/** A use case behind a captain or player link, which verifies the token itself. */
export async function viaLink<T>(work: (deps: Deps) => Promise<T>): Promise<ActionResult<T>> {
  const deps = await linkDeps();
  return refreshOnSuccess(await run(() => work(deps)));
}

export function toFormState<T>(result: ActionResult<T>, message: (data: T) => string): FormState {
  return result.ok
    ? { error: null, done: true, message: message(result.data) }
    : { error: result.error };
}

/** Moves on to the next screen, or keeps the form open with the error. */
export function redirectOnSuccess(result: ActionResult<unknown>, href: string): FormState {
  if (!result.ok) return { error: result.error };
  redirect(href);
}
