import { z } from "zod";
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
  SlotRental,
  Team,
  Venue,
} from "@/application/ports";
import type { MatchStatus, Side } from "@/domain/matches/match";
import type { MatchResult, ResultStatus } from "@/domain/matches/result";
import { POSITIONS } from "@/domain/players/free-player";
import type { SlotRef } from "@/domain/scheduling/slots";
import { WEEKDAYS } from "@/domain/time/calendar";
import { DEFAULT_SETTINGS, type VenueSettings } from "@/domain/venue/venue-settings";
import type { Json, Tables, TablesInsert } from "./database.types";

/** The values the CHECK constraints in the migrations allow. */
const MATCH_STATUSES: readonly MatchStatus[] = [
  "draft",
  "pending",
  "confirmed",
  "reschedule_proposed",
  "needs_decision",
  "late_cancelled",
  "cancelled",
  "postponed",
];
const SIDES: readonly Side[] = ["home", "away"];
const ACTORS: readonly Actor[] = ["manager", ...SIDES, "system"];
const RESULT_STATUSES: readonly ResultStatus[] = ["reported", "confirmed", "disputed"];
const RESULT_SOURCES: readonly MatchResult["by"][] = [...SIDES, "manager"];

/** Narrows a checked column to the domain type; a value outside it means the two have drifted. */
function oneOf<T extends string | number>(
  values: readonly T[],
  value: string | number,
  column: string,
): T {
  const known = values.find((candidate) => candidate === value);
  if (known === undefined) throw new Error(`Neočekivana vrednost u koloni ${column}: ${value}`);
  return known;
}

const sideOf = (value: string | null, column: string) =>
  value === null ? null : oneOf(SIDES, value, column);

const isRecord = (value: Json): value is { [key: string]: Json | undefined } =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const weekday = z.literal(WEEKDAYS);
const settingsShape = {
  weekdays: z.array(weekday),
  firstTime: z.string(),
  lastTime: z.string(),
  matchMinutes: z.number(),
  lockWeekday: weekday,
  lockTime: z.string(),
  confirmWeekday: weekday,
  confirmTime: z.string(),
  reminderHoursBeforeDeadline: z.number(),
  escalationHours: z.number(),
  freeCancellationHours: z.number(),
  groupMessageTemplate: z.string(),
} satisfies Record<keyof VenueSettings, z.ZodType>;
/** Settings saved before a field existed fall back to its default; a wrong type is refused. */
const storedSettings = z.object(settingsShape).partial() satisfies z.ZodType<
  Partial<VenueSettings>
>;

function toSettings(value: Json): VenueSettings {
  return { ...DEFAULT_SETTINGS, ...storedSettings.parse(value) };
}

/** jsonb takes mutable arrays; the domain keeps them readonly. */
export const settingsJson = (settings: VenueSettings) => ({
  ...settings,
  weekdays: [...settings.weekdays],
});

export const toVenue = (row: Tables<"venues">): Venue => ({
  id: row.id,
  name: row.name,
  city: row.city,
  slug: row.slug,
  settings: toSettings(row.settings),
  settingsSavedAt: row.settings_saved_at,
  setupCompleted: row.setup_completed,
  publicSlots: row.public_slots,
  contactPhone: row.contact_phone,
});

export const toRental = (row: Tables<"slot_rentals">): SlotRental => ({
  id: row.id,
  venueId: row.venue_id,
  date: row.slot_date,
  time: row.slot_time,
  courtId: row.court_id,
  note: row.note,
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

/** The constraint keeps the five result columns set together, so one null means no result. */
function resultOf(row: Tables<"matches">): MatchResult | null {
  const { home_score, away_score, result_status, result_by, result_at } = row;
  if (
    home_score === null ||
    away_score === null ||
    result_status === null ||
    result_by === null ||
    result_at === null
  ) {
    return null;
  }
  return {
    home: home_score,
    away: away_score,
    status: oneOf(RESULT_STATUSES, result_status, "result_status"),
    by: oneOf(RESULT_SOURCES, result_by, "result_by"),
    at: result_at,
  };
}

export const toMatch = (row: Tables<"matches">): MatchRecord => ({
  id: row.id,
  venueId: row.venue_id,
  leagueId: row.league_id,
  roundId: row.round_id,
  homeTeamId: row.home_team_id,
  awayTeamId: row.away_team_id,
  slot: slotOf(row.slot_date, row.slot_time, row.court_id),
  status: oneOf(MATCH_STATUSES, row.status, "status"),
  confirmedHome: row.confirmed_home,
  confirmedAway: row.confirmed_away,
  proposedSlot: slotOf(row.proposed_date, row.proposed_time, row.proposed_court_id),
  proposedBy: sideOf(row.proposed_by, "proposed_by"),
  cancelledBy: sideOf(row.cancelled_by, "cancelled_by"),
  depositUsed: row.deposit_used,
  homePlayerId: row.home_player_id,
  awayPlayerId: row.away_player_id,
  result: resultOf(row),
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
    home_score: match.result?.home ?? null,
    away_score: match.result?.away ?? null,
    result_status: match.result?.status ?? null,
    result_by: match.result?.by ?? null,
    result_at: match.result?.at ?? null,
  };
}

export const toPlayer = (row: Tables<"free_players">): Player => ({
  id: row.id,
  venueId: row.venue_id,
  name: row.name,
  phone: row.phone,
  position: oneOf(POSITIONS, row.position, "position"),
  weekdays: row.weekdays.map((day) => oneOf(WEEKDAYS, day, "weekdays")),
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
  actor: oneOf(ACTORS, row.actor, "actor"),
  type: row.type,
  payload: isRecord(row.payload) ? row.payload : {},
  channel: row.channel,
  createdAt: row.created_at,
});
