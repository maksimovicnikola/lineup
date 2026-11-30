import "server-only";
import { unstable_rethrow } from "next/navigation";
import { AppError } from "@/application/errors";
import { MatchRuleError } from "@/domain/matches/match";
import type { ActionResult } from "@/ui/action-result";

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

export function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

export function texts(form: FormData, name: string): string[] {
  return form.getAll(name).filter((value): value is string => typeof value === "string");
}
