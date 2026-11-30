import { upcomingMonday } from "@/domain/time/calendar";
import { AppError } from "./errors";
import { loadVenue, today } from "./lookups";
import type { Deps } from "./ports";

export const SETUP_STEPS = ["basics", "courts", "slots", "leagues", "teams", "done"] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];

export const SETUP_STEP_LABEL: Record<SetupStep, string> = {
  basics: "Balon",
  courts: "Tereni",
  slots: "Termini",
  leagues: "Lige",
  teams: "Ekipe",
  done: "Kraj",
};

export async function getSetupState(deps: Deps, venueId: string) {
  const [venue, courts, leagues, teams] = await Promise.all([
    loadVenue(deps, venueId),
    deps.repos.courts.list(venueId),
    deps.repos.leagues.list(venueId),
    deps.repos.teams.list(venueId),
  ]);
  let step: SetupStep = "done";
  if (!venue.name.trim()) step = "basics";
  else if (courts.length === 0) step = "courts";
  else if (!venue.settingsSavedAt) step = "slots";
  else if (leagues.length === 0) step = "leagues";
  else if (teams.length === 0) step = "teams";
  return {
    venue,
    courts,
    leagues,
    teams,
    step,
    completed: venue.setupCompleted,
    newLeagueStart: upcomingMonday(today(deps)),
  };
}

export async function completeSetup(deps: Deps, venueId: string) {
  const state = await getSetupState(deps, venueId);
  if (state.step !== "done") throw new AppError("Završite sve korake pre kraja postavke.");
  return deps.repos.venues.update(venueId, { setupCompleted: true });
}
