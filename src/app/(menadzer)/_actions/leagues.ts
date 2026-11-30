"use server";

import { createLeague } from "@/application/leagues";
import { asManager, toFormState } from "@/server/action";
import { text } from "@/server/form";
import type { FormState } from "@/ui/action-result";

export async function createLeagueAction(_: FormState, form: FormData): Promise<FormState> {
  const result = await asManager(({ deps, venueId }) =>
    createLeague(deps, venueId, {
      name: text(form, "name"),
      legs: text(form, "legs") === "2" ? 2 : 1,
      startDate: text(form, "startDate"),
    }),
  );
  return toFormState(result, (league) => `${league.name} je napravljena.`);
}
