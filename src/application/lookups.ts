import type { Side } from "@/domain/matches/match";
import type { MessageSlot } from "@/domain/messaging/messages";
import type { SlotRef } from "@/domain/scheduling/slots";
import { localDateOf, type IsoDate } from "@/domain/time/calendar";
import { requireFound } from "./errors";
import type { Court, Deps, MatchRecord, Player, Round, Team, Venue } from "./ports";

export async function loadVenue(deps: Deps, venueId: string): Promise<Venue> {
  return requireFound(await deps.repos.venues.get(venueId), "Balon nije pronađen.");
}

export async function loadTeam(deps: Deps, venueId: string, teamId: string): Promise<Team> {
  return requireFound(await deps.repos.teams.get(venueId, teamId), "Ekipa nije pronađena.");
}

export async function loadRound(deps: Deps, venueId: string, roundId: string): Promise<Round> {
  return requireFound(await deps.repos.rounds.get(venueId, roundId), "Kolo nije pronađeno.");
}

export async function loadMatch(
  deps: Deps,
  venueId: string,
  matchId: string,
): Promise<MatchRecord> {
  return requireFound(await deps.repos.matches.get(venueId, matchId), "Meč nije pronađen.");
}

export async function loadPlayer(deps: Deps, venueId: string, playerId: string): Promise<Player> {
  return requireFound(await deps.repos.players.get(venueId, playerId), "Igrač nije pronađen.");
}

/** Today in the venue's time zone. */
export function today(deps: Deps): IsoDate {
  return localDateOf(deps.clock.now());
}

export function nameMap(items: readonly { id: string; name: string }[]): Map<string, string> {
  return new Map(items.map((item) => [item.id, item.name]));
}

export function courtName(courts: readonly Court[], slot: SlotRef): string {
  return courts.find((court) => court.id === slot.courtId)?.name ?? "";
}

export function messageSlot(courts: readonly Court[], slot: SlotRef): MessageSlot {
  return { date: slot.date, time: slot.time, courtName: courtName(courts, slot) };
}

/** The free player a captain marked as found for their side of the match. */
export function freePlayerOf(match: MatchRecord, side: Side): string | null {
  return side === "home" ? match.homePlayerId : match.awayPlayerId;
}
