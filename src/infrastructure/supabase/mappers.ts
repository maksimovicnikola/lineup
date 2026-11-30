import type {
  Actor,
  Court,
  League,
  MatchEventRecord,
  MatchRecord,
  NewMatch,
  Player,
  RatingRecord,
  Round,
  Team,
  Venue,
} from "@/application/ports";
import type { Position } from "@/domain/players/free-player";
import type { SlotRef } from "@/domain/scheduling/slots";
import type { Weekday } from "@/domain/time/calendar";
import { DEFAULT_SETTINGS, type VenueSettings } from "@/domain/venue/venue-settings";
import type { Json, Tables, TablesInsert } from "./database.types";

function toSettings(value: Json): VenueSettings {
  const stored = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  return { ...DEFAULT_SETTINGS, ...(stored as Partial<VenueSettings>) };
}

export const toVenue = (row: Tables<"venues">): Venue => ({
  id: row.id,
  name: row.name,
  city: row.city,
  slug: row.slug,
  settings: toSettings(row.settings),
  settingsSavedAt: row.settings_saved_at,
  setupCompleted: row.setup_completed,
});

export const toCourt = (row: Tables<"courts">): Court => ({
  id: row.id,
  venueId: row.venue_id,
  name: row.name,
  position: row.position,
});

export const toLeague = (row: Tables<"leagues">): League => ({
  id: row.id,
  venueId: row.venue_id,
  name: row.name,
  legs: row.legs === 2 ? 2 : 1,
  startDate: row.start_date,
  createdAt: row.created_at,
});

export const toTeam = (row: Tables<"teams">): Team => ({
  id: row.id,
  venueId: row.venue_id,
  leagueId: row.league_id,
  name: row.name,
  captainName: row.captain_name,
  captainPhone: row.captain_phone,
  linkVersion: row.link_version,
  availability: row.availability,
  availabilityUpdatedAt: row.availability_updated_at,
  createdAt: row.created_at,
});

export const toRound = (row: Tables<"rounds">): Round => ({
  id: row.id,
  venueId: row.venue_id,
  leagueId: row.league_id,
  number: row.number,
  weekStart: row.week_start,
  status: row.status === "sent" ? "sent" : "draft",
  sentAt: row.sent_at,
});

function slotOf(date: string | null, time: string | null, courtId: string | null): SlotRef | null {
  return date && time && courtId ? { date, time, courtId } : null;
}

export const toMatch = (row: Tables<"matches">): MatchRecord => ({
  id: row.id,
  venueId: row.venue_id,
  leagueId: row.league_id,
  roundId: row.round_id,
  homeTeamId: row.home_team_id,
  awayTeamId: row.away_team_id,
  slot: slotOf(row.slot_date, row.slot_time, row.court_id),
  status: row.status as MatchRecord["status"],
  confirmedHome: row.confirmed_home,
  confirmedAway: row.confirmed_away,
  proposedSlot: slotOf(row.proposed_date, row.proposed_time, row.proposed_court_id),
  proposedBy: row.proposed_by as MatchRecord["proposedBy"],
  cancelledBy: row.cancelled_by as MatchRecord["cancelledBy"],
  depositUsed: row.deposit_used,
  homePlayerId: row.home_player_id,
  awayPlayerId: row.away_player_id,
});

export function matchRow(match: NewMatch): TablesInsert<"matches"> {
  return {
    venue_id: match.venueId,
    league_id: match.leagueId,
    round_id: match.roundId,
    home_team_id: match.homeTeamId,
    away_team_id: match.awayTeamId,
    slot_date: match.slot?.date ?? null,
    slot_time: match.slot?.time ?? null,
    court_id: match.slot?.courtId ?? null,
    status: match.status,
    confirmed_home: match.confirmedHome,
    confirmed_away: match.confirmedAway,
    proposed_date: match.proposedSlot?.date ?? null,
    proposed_time: match.proposedSlot?.time ?? null,
    proposed_court_id: match.proposedSlot?.courtId ?? null,
    proposed_by: match.proposedBy,
    cancelled_by: match.cancelledBy,
    deposit_used: match.depositUsed,
    home_player_id: match.homePlayerId,
    away_player_id: match.awayPlayerId,
  };
}

export const toPlayer = (row: Tables<"free_players">): Player => ({
  id: row.id,
  venueId: row.venue_id,
  name: row.name,
  phone: row.phone,
  position: row.position as Position,
  weekdays: row.weekdays as Weekday[],
  active: row.active,
  linkVersion: row.link_version,
  createdAt: row.created_at,
});

export const toRating = (row: Tables<"ratings">): RatingRecord => ({
  id: row.id,
  venueId: row.venue_id,
  playerId: row.player_id,
  teamId: row.team_id,
  matchId: row.match_id,
  score: row.score,
  comment: row.comment,
  hidden: row.hidden,
  createdAt: row.created_at,
});

export const toEvent = (row: Tables<"match_events">): MatchEventRecord => ({
  id: row.id,
  venueId: row.venue_id,
  matchId: row.match_id,
  actor: row.actor as Actor,
  type: row.type,
  payload: (row.payload ?? {}) as Record<string, unknown>,
  channel: row.channel,
  createdAt: row.created_at,
});
