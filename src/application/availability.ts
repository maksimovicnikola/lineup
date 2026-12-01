import { availabilityReminderMessage, formatDeadline } from "@/domain/messaging/messages";
import type { IsoDate, LocalDateTime } from "@/domain/time/calendar";
import { roundDeadlines, type VenueSettings } from "@/domain/venue/venue-settings";
import { AppError } from "./errors";
import { captainLink } from "./links";
import { loadRound, loadTeam, loadVenue } from "./lookups";
import { captainRecipient, prepareGroupMessage, prepareMessage } from "./messaging";
import type { Deps, PreparedDelivery, Team } from "./ports";

/** The algorithm gives no slot to a team without availability. */
export function lacksAvailability(team: Pick<Team, "availability">): boolean {
  return team.availability.length === 0;
}

export type AvailabilityLock = { deadline: LocalDateTime; passed: boolean };

/** When availability locks for the round that starts on `weekStart`. */
export function availabilityLock(
  weekStart: IsoDate,
  settings: VenueSettings,
  now: Date,
): AvailabilityLock {
  const { lockAt, lockDeadline } = roundDeadlines(weekStart, settings);
  return { deadline: lockDeadline, passed: lockAt <= now };
}

export async function remindAvailability(
  deps: Deps,
  venueId: string,
  roundId: string,
  teamId: string,
): Promise<PreparedDelivery> {
  const [round, venue, team] = await Promise.all([
    loadRound(deps, venueId, roundId),
    loadVenue(deps, venueId),
    loadTeam(deps, venueId, teamId),
  ]);
  if (team.leagueId !== round.leagueId) throw new AppError("Ekipa ne igra u ovoj ligi.");
  if (!lacksAvailability(team)) throw new AppError("Ekipa je već unela dostupnost.");
  const lock = availabilityLock(round.weekStart, venue.settings, deps.clock.now());
  const message = availabilityReminderMessage({
    recipient: captainRecipient(team),
    teamName: team.name,
    lock: lock.passed ? null : lock.deadline,
    link: captainLink(deps, team),
  });
  return prepareMessage(deps, venueId, message, null);
}

export async function remindAvailabilityAll(
  deps: Deps,
  venueId: string,
  roundId: string,
): Promise<PreparedDelivery> {
  const round = await loadRound(deps, venueId, roundId);
  const [venue, teams] = await Promise.all([
    loadVenue(deps, venueId),
    deps.repos.teams.list(venueId, { leagueId: round.leagueId }),
  ]);
  const missing = teams.filter(lacksAvailability);
  if (missing.length === 0) throw new AppError("Sve ekipe su unele dostupnost.");
  const lock = availabilityLock(round.weekStart, venue.settings, deps.clock.now());
  const until = lock.passed ? "što pre" : `do ${formatDeadline(lock.deadline)}`;
  const text =
    `Podsetnik: dostupnost još nisu unele ekipe ${missing.map((team) => team.name).join(", ")}. ` +
    `Označite kada možete da igrate preko svog ličnog linka ${until}; ` +
    "bez toga ekipa ne dobija termin.";
  return prepareGroupMessage(deps, venueId, {
    kind: "group_reminder",
    groupName: "Grupa kapitena",
    text,
  });
}
