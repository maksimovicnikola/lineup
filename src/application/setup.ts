import type { SlotSettings } from "@/domain/scheduling/slots";
import { formatPhone } from "@/domain/teams/phone";
import {
  validateTeamImport,
  type ImportRow,
  type ImportValidation,
} from "@/domain/teams/team-import";
import { isoWeekday, isValidDate } from "@/domain/time/calendar";
import { validateSettings, type VenueSettings } from "@/domain/venue/venue-settings";
import { captainLink } from "./captain";
import { AppError, requireFound } from "./errors";
import type { Deps, League } from "./ports";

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

async function venueOf(deps: Deps, venueId: string) {
  return requireFound(await deps.repos.venues.get(venueId), "Balon nije pronađen.");
}

export async function getSetupState(deps: Deps, venueId: string) {
  const venue = await venueOf(deps, venueId);
  const [courts, leagues, teams] = await Promise.all([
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
  return { venue, courts, leagues, teams, step, completed: venue.setupCompleted };
}

export async function saveVenueBasics(
  deps: Deps,
  venueId: string,
  input: { name: string; city: string },
) {
  const name = input.name.trim();
  if (!name) throw new AppError("Unesite naziv balona.");
  if (name.length > 80) throw new AppError("Naziv balona može imati najviše 80 znakova.");
  return deps.repos.venues.update(venueId, { name, city: input.city.trim() });
}

function cleanCourtNames(names: readonly string[]): string[] {
  const cleaned = names.map((name) => name.trim()).filter(Boolean);
  if (cleaned.length === 0) throw new AppError("Dodajte bar jedan teren.");
  if (cleaned.length > 12) throw new AppError("Balon može imati najviše 12 terena.");
  if (new Set(cleaned.map((name) => name.toLocaleLowerCase("sr-Latn"))).size !== cleaned.length) {
    throw new AppError("Tereni moraju imati različite nazive.");
  }
  return cleaned;
}

export async function saveCourts(deps: Deps, venueId: string, names: readonly string[]) {
  return deps.repos.courts.replace(venueId, cleanCourtNames(names));
}

export async function saveSlotSettings(deps: Deps, venueId: string, slots: SlotSettings) {
  const venue = await venueOf(deps, venueId);
  const settings: VenueSettings = { ...venue.settings, ...slots };
  const [error] = validateSettings(settings);
  if (error) throw new AppError(error);
  return deps.repos.venues.update(venueId, {
    settings,
    settingsSavedAt: deps.clock.now().toISOString(),
  });
}

export async function saveSettings(
  deps: Deps,
  venueId: string,
  input: { courts: readonly string[]; settings: VenueSettings },
) {
  const courts = cleanCourtNames(input.courts);
  const [error] = validateSettings(input.settings);
  if (error) throw new AppError(error);
  await deps.repos.courts.replace(venueId, courts);
  return deps.repos.venues.update(venueId, {
    settings: input.settings,
    settingsSavedAt: deps.clock.now().toISOString(),
  });
}

export async function createLeague(
  deps: Deps,
  venueId: string,
  input: { name: string; legs: 1 | 2; startDate: string },
): Promise<League> {
  const name = input.name.trim();
  if (!name) throw new AppError("Unesite naziv lige.");
  if (!isValidDate(input.startDate)) throw new AppError("Unesite datum početka.");
  if (isoWeekday(input.startDate) !== 1) throw new AppError("Prvo kolo počinje u ponedeljak.");
  if (input.legs !== 1 && input.legs !== 2) throw new AppError("Izaberite jedan ili dva kruga.");
  const leagues = await deps.repos.leagues.list(venueId);
  if (
    leagues.some(
      (league) => league.name.toLocaleLowerCase("sr-Latn") === name.toLocaleLowerCase("sr-Latn"),
    )
  ) {
    throw new AppError("Liga sa tim nazivom već postoji.");
  }
  return deps.repos.leagues.create(venueId, { name, legs: input.legs, startDate: input.startDate });
}

export async function previewTeamImport(
  deps: Deps,
  venueId: string,
  rows: readonly ImportRow[],
): Promise<ImportValidation> {
  const [leagues, teams] = await Promise.all([
    deps.repos.leagues.list(venueId),
    deps.repos.teams.list(venueId),
  ]);
  return validateTeamImport(rows, {
    leagues,
    existingTeams: teams.map((team) => ({
      name: team.name,
      leagueId: team.leagueId,
      phone: team.captainPhone,
    })),
  });
}

export async function importTeams(deps: Deps, venueId: string, rows: readonly ImportRow[]) {
  const validation = await previewTeamImport(deps, venueId, rows);
  const valid = validation.rows.flatMap((row) => (row.team ? [row.team] : []));
  if (valid.length > 0) await deps.repos.teams.createMany(venueId, valid);
  return { ...validation, saved: valid.length };
}

export async function addTeam(deps: Deps, venueId: string, row: ImportRow) {
  const validation = await previewTeamImport(deps, venueId, [row]);
  const [result] = validation.rows;
  if (!result) throw new AppError("Unesite podatke o ekipi.");
  if (!result.team) throw new AppError(result.errors.join(". "));
  const [team] = await deps.repos.teams.createMany(venueId, [result.team]);
  return team!;
}

export async function completeSetup(deps: Deps, venueId: string) {
  const state = await getSetupState(deps, venueId);
  if (state.step !== "done") throw new AppError("Završite sve korake pre kraja postavke.");
  return deps.repos.venues.update(venueId, { setupCompleted: true });
}

export type TeamFilter = { leagueId?: string; search?: string; availability?: "all" | "missing" };

export async function listTeams(deps: Deps, venueId: string, filter: TeamFilter) {
  const [teams, leagues] = await Promise.all([
    deps.repos.teams.list(venueId, filter.leagueId ? { leagueId: filter.leagueId } : undefined),
    deps.repos.leagues.list(venueId),
  ]);
  const leagueName = new Map(leagues.map((league) => [league.id, league.name]));
  const search = filter.search?.trim().toLocaleLowerCase("sr-Latn") ?? "";
  const rows = teams
    .filter((team) => filter.availability !== "missing" || team.availability.length === 0)
    .filter(
      (team) =>
        !search || `${team.name} ${team.captainName}`.toLocaleLowerCase("sr-Latn").includes(search),
    )
    .map((team) => ({
      id: team.id,
      name: team.name,
      leagueId: team.leagueId,
      leagueName: leagueName.get(team.leagueId) ?? "",
      captainName: team.captainName,
      phone: formatPhone(team.captainPhone),
      availabilityEntered: team.availability.length > 0,
      link: captainLink(deps, team),
    }));
  return { rows, leagues, total: teams.length };
}

export async function regenerateLink(deps: Deps, venueId: string, teamId: string) {
  const team = requireFound(await deps.repos.teams.get(venueId, teamId), "Ekipa nije pronađena.");
  const updated = await deps.repos.teams.update(venueId, teamId, {
    linkVersion: team.linkVersion + 1,
  });
  return captainLink(deps, updated);
}
