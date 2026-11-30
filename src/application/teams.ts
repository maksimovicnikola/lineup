import { formatPhone } from "@/domain/teams/phone";
import {
  validateTeamImport,
  type ImportRow,
  type ImportValidation,
} from "@/domain/teams/team-import";
import { nameKey } from "@/domain/text/name-key";
import { AppError } from "./errors";
import { captainLink } from "./links";
import { loadTeam, nameMap } from "./lookups";
import type { Deps } from "./ports";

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

export type TeamFilter = {
  /** A league id, "all" for every league; by default the first league. */
  league?: string;
  search?: string;
  availability?: "all" | "missing";
};

export async function listTeams(deps: Deps, venueId: string, filter: TeamFilter) {
  const leagues = await deps.repos.leagues.list(venueId);
  const leagueId =
    filter.league === "all"
      ? undefined
      : (leagues.find((league) => league.id === filter.league) ?? leagues[0])?.id;
  const teams = await deps.repos.teams.list(venueId, leagueId ? { leagueId } : undefined);
  const leagueNames = nameMap(leagues);
  const search = nameKey(filter.search ?? "");
  const rows = teams
    .filter((team) => filter.availability !== "missing" || team.availability.length === 0)
    .filter((team) => !search || nameKey(`${team.name} ${team.captainName}`).includes(search))
    .map((team) => ({
      id: team.id,
      name: team.name,
      leagueId: team.leagueId,
      leagueName: leagueNames.get(team.leagueId) ?? "",
      captainName: team.captainName,
      phone: formatPhone(team.captainPhone),
      availabilityEntered: team.availability.length > 0,
      link: captainLink(deps, team),
    }));
  return {
    rows,
    leagues: leagues.map(({ id, name }) => ({ id, name })),
    leagueId: leagueId ?? null,
    total: teams.length,
  };
}

export async function regenerateLink(deps: Deps, venueId: string, teamId: string) {
  const team = await loadTeam(deps, venueId, teamId);
  const updated = await deps.repos.teams.update(venueId, teamId, {
    linkVersion: team.linkVersion + 1,
  });
  return captainLink(deps, updated);
}
