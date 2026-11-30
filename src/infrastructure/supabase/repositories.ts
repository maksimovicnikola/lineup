import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/application/errors";
import type {
  Court,
  League,
  MatchRecord,
  NewMatch,
  Player,
  RatingRecord,
  Repositories,
  Round,
  Team,
  Venue,
} from "@/application/ports";
import type { Position } from "@/domain/players/free-player";
import type { SlotRef } from "@/domain/scheduling/slots";
import type { Weekday } from "@/domain/time/calendar";
import { DEFAULT_SETTINGS, type VenueSettings } from "@/domain/venue/venue-settings";
import type { Database, Json, Tables, TablesInsert } from "./database.types";

export type LineupClient = SupabaseClient<Database>;

const UNIQUE_MESSAGES: Record<string, string> = {
  matches_one_per_slot: "Termin je zauzet.",
  teams_phone_per_venue: "Taj broj telefona već ima kapiten druge ekipe.",
  teams_league_id_name_key: "Ekipa već postoji u ligi.",
  leagues_venue_id_name_key: "Liga sa tim nazivom već postoji.",
  free_players_venue_id_phone_key: "Igrač sa tim brojem je već prijavljen.",
  ratings_player_id_match_id_team_id_key: "Igrač je već ocenjen za ovaj meč.",
};

function fail(error: PostgrestError): never {
  if (error.code === "23505") {
    const constraint = Object.keys(UNIQUE_MESSAGES).find((name) => error.message.includes(name));
    throw new AppError(constraint ? UNIQUE_MESSAGES[constraint]! : "Podatak već postoji.");
  }
  throw new Error(`Supabase: ${error.message}`);
}

function data<T>(result: { data: T; error: PostgrestError | null }): NonNullable<T> {
  if (result.error) fail(result.error);
  if (result.data === null || result.data === undefined) {
    throw new Error("Supabase: prazan odgovor.");
  }
  return result.data;
}

function maybe<T>(result: { data: T; error: PostgrestError | null }): T | null {
  if (result.error) fail(result.error);
  return result.data;
}

function check(result: { error: PostgrestError | null }) {
  if (result.error) fail(result.error);
}

function toSettings(value: Json): VenueSettings {
  const stored = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  return { ...DEFAULT_SETTINGS, ...(stored as Partial<VenueSettings>) };
}

const toVenue = (row: Tables<"venues">): Venue => ({
  id: row.id,
  name: row.name,
  city: row.city,
  slug: row.slug,
  settings: toSettings(row.settings),
  settingsSavedAt: row.settings_saved_at,
  setupCompleted: row.setup_completed,
});

const toCourt = (row: Tables<"courts">): Court => ({
  id: row.id,
  venueId: row.venue_id,
  name: row.name,
  position: row.position,
});

const toLeague = (row: Tables<"leagues">): League => ({
  id: row.id,
  venueId: row.venue_id,
  name: row.name,
  legs: row.legs === 2 ? 2 : 1,
  startDate: row.start_date,
  createdAt: row.created_at,
});

const toTeam = (row: Tables<"teams">): Team => ({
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

const toRound = (row: Tables<"rounds">): Round => ({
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

const toMatch = (row: Tables<"matches">): MatchRecord => ({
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

function matchRow(match: NewMatch): TablesInsert<"matches"> {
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

const toPlayer = (row: Tables<"free_players">): Player => ({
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

const toRating = (row: Tables<"ratings">): RatingRecord => ({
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

export function supabaseRepositories(db: LineupClient): Repositories {
  return {
    venues: {
      async get(venueId) {
        const row = maybe(await db.from("venues").select().eq("id", venueId).maybeSingle());
        return row ? toVenue(row) : null;
      },
      async bySlug(slug) {
        const row = maybe(await db.from("venues").select().eq("slug", slug).maybeSingle());
        return row ? toVenue(row) : null;
      },
      async update(venueId, patch) {
        const row = data(
          await db
            .from("venues")
            .update({
              name: patch.name,
              city: patch.city,
              settings: patch.settings as NonNullable<Json> | undefined,
              settings_saved_at: patch.settingsSavedAt,
              setup_completed: patch.setupCompleted,
            })
            .eq("id", venueId)
            .select()
            .single(),
        );
        return toVenue(row);
      },
    },
    courts: {
      async list(venueId) {
        const rows = data(
          await db.from("courts").select().eq("venue_id", venueId).order("position"),
        );
        return rows.map(toCourt);
      },
      async replace(venueId, names) {
        check(
          await db.from("courts").delete().eq("venue_id", venueId).gt("position", names.length),
        );
        const rows = data(
          await db
            .from("courts")
            .upsert(
              names.map((name, index) => ({ venue_id: venueId, name, position: index + 1 })),
              { onConflict: "venue_id,position" },
            )
            .select()
            .order("position"),
        );
        return rows.map(toCourt);
      },
    },
    leagues: {
      async list(venueId) {
        const rows = data(await db.from("leagues").select().eq("venue_id", venueId).order("name"));
        return rows.map(toLeague);
      },
      async get(venueId, leagueId) {
        const row = maybe(
          await db
            .from("leagues")
            .select()
            .eq("venue_id", venueId)
            .eq("id", leagueId)
            .maybeSingle(),
        );
        return row ? toLeague(row) : null;
      },
      async create(venueId, league) {
        const row = data(
          await db
            .from("leagues")
            .insert({
              venue_id: venueId,
              name: league.name,
              legs: league.legs,
              start_date: league.startDate,
            })
            .select()
            .single(),
        );
        return toLeague(row);
      },
    },
    teams: {
      async list(venueId, filter) {
        let query = db.from("teams").select().eq("venue_id", venueId);
        if (filter?.leagueId) query = query.eq("league_id", filter.leagueId);
        return data(await query.order("seq")).map(toTeam);
      },
      async get(venueId, teamId) {
        const row = maybe(
          await db.from("teams").select().eq("venue_id", venueId).eq("id", teamId).maybeSingle(),
        );
        return row ? toTeam(row) : null;
      },
      async findById(teamId) {
        const row = maybe(await db.from("teams").select().eq("id", teamId).maybeSingle());
        return row ? toTeam(row) : null;
      },
      async createMany(venueId, teams) {
        const rows = data(
          await db
            .from("teams")
            .insert(
              teams.map((team) => ({
                venue_id: venueId,
                league_id: team.leagueId,
                name: team.name,
                captain_name: team.captainName,
                captain_phone: team.phone,
              })),
            )
            .select()
            .order("seq"),
        );
        return rows.map(toTeam);
      },
      async update(venueId, teamId, patch) {
        const row = data(
          await db
            .from("teams")
            .update({
              name: patch.name,
              captain_name: patch.captainName,
              captain_phone: patch.captainPhone,
              link_version: patch.linkVersion,
              availability: patch.availability,
              availability_updated_at: patch.availabilityUpdatedAt,
            })
            .eq("venue_id", venueId)
            .eq("id", teamId)
            .select()
            .single(),
        );
        return toTeam(row);
      },
    },
    rounds: {
      async list(venueId, filter) {
        let query = db.from("rounds").select().eq("venue_id", venueId);
        if (filter?.leagueId) query = query.eq("league_id", filter.leagueId);
        return data(await query.order("number")).map(toRound);
      },
      async get(venueId, roundId) {
        const row = maybe(
          await db.from("rounds").select().eq("venue_id", venueId).eq("id", roundId).maybeSingle(),
        );
        return row ? toRound(row) : null;
      },
      async byNumber(venueId, leagueId, number) {
        const row = maybe(
          await db
            .from("rounds")
            .select()
            .eq("venue_id", venueId)
            .eq("league_id", leagueId)
            .eq("number", number)
            .maybeSingle(),
        );
        return row ? toRound(row) : null;
      },
      async create(venueId, round) {
        const row = data(
          await db
            .from("rounds")
            .insert({
              venue_id: venueId,
              league_id: round.leagueId,
              number: round.number,
              week_start: round.weekStart,
              status: round.status,
            })
            .select()
            .single(),
        );
        return toRound(row);
      },
      async update(venueId, roundId, patch) {
        const row = data(
          await db
            .from("rounds")
            .update({ status: patch.status, sent_at: patch.sentAt })
            .eq("venue_id", venueId)
            .eq("id", roundId)
            .select()
            .single(),
        );
        return toRound(row);
      },
    },
    matches: {
      async list(venueId, filter) {
        let query = db.from("matches").select().eq("venue_id", venueId);
        if (filter.roundId) query = query.eq("round_id", filter.roundId);
        if (filter.leagueId) query = query.eq("league_id", filter.leagueId);
        if (filter.teamId) {
          query = query.or(`home_team_id.eq.${filter.teamId},away_team_id.eq.${filter.teamId}`);
        }
        if (filter.from) query = query.gte("slot_date", filter.from);
        if (filter.to) query = query.lte("slot_date", filter.to);
        const rows = data(
          await query
            .order("slot_date", { nullsFirst: false })
            .order("slot_time", { nullsFirst: false })
            .order("created_at"),
        );
        return rows.map(toMatch);
      },
      async get(venueId, matchId) {
        const row = maybe(
          await db.from("matches").select().eq("venue_id", venueId).eq("id", matchId).maybeSingle(),
        );
        return row ? toMatch(row) : null;
      },
      async replaceForRound(venueId, roundId, matches) {
        check(await db.from("matches").delete().eq("venue_id", venueId).eq("round_id", roundId));
        if (matches.length === 0) return [];
        const rows = data(await db.from("matches").insert(matches.map(matchRow)).select());
        return rows.map(toMatch);
      },
      async save(match) {
        const row = data(
          await db
            .from("matches")
            .update(matchRow(match))
            .eq("venue_id", match.venueId)
            .eq("id", match.id)
            .select()
            .single(),
        );
        return toMatch(row);
      },
    },
    players: {
      async list(venueId) {
        const rows = data(
          await db.from("free_players").select().eq("venue_id", venueId).order("created_at"),
        );
        return rows.map(toPlayer);
      },
      async get(venueId, playerId) {
        const row = maybe(
          await db
            .from("free_players")
            .select()
            .eq("venue_id", venueId)
            .eq("id", playerId)
            .maybeSingle(),
        );
        return row ? toPlayer(row) : null;
      },
      async findById(playerId) {
        const row = maybe(await db.from("free_players").select().eq("id", playerId).maybeSingle());
        return row ? toPlayer(row) : null;
      },
      async findByPhone(venueId, phone) {
        const row = maybe(
          await db
            .from("free_players")
            .select()
            .eq("venue_id", venueId)
            .eq("phone", phone)
            .maybeSingle(),
        );
        return row ? toPlayer(row) : null;
      },
      async create(venueId, player) {
        const row = data(
          await db
            .from("free_players")
            .insert({
              venue_id: venueId,
              name: player.name,
              phone: player.phone,
              position: player.position,
              weekdays: [...player.weekdays],
            })
            .select()
            .single(),
        );
        return toPlayer(row);
      },
      async update(venueId, playerId, patch) {
        const row = data(
          await db
            .from("free_players")
            .update({
              name: patch.name,
              position: patch.position,
              weekdays: patch.weekdays ? [...patch.weekdays] : undefined,
              active: patch.active,
              link_version: patch.linkVersion,
            })
            .eq("venue_id", venueId)
            .eq("id", playerId)
            .select()
            .single(),
        );
        return toPlayer(row);
      },
    },
    ratings: {
      async list(venueId, filter) {
        let query = db.from("ratings").select().eq("venue_id", venueId);
        if (filter?.playerId) query = query.eq("player_id", filter.playerId);
        if (filter?.teamId) query = query.eq("team_id", filter.teamId);
        return data(await query.order("created_at")).map(toRating);
      },
      async create(venueId, rating) {
        const row = data(
          await db
            .from("ratings")
            .insert({
              venue_id: venueId,
              player_id: rating.playerId,
              team_id: rating.teamId,
              match_id: rating.matchId,
              score: rating.score,
              comment: rating.comment,
            })
            .select()
            .single(),
        );
        return toRating(row);
      },
      async setHidden(venueId, ratingId, hidden) {
        check(
          await db.from("ratings").update({ hidden }).eq("venue_id", venueId).eq("id", ratingId),
        );
      },
    },
    events: {
      async append(venueId, entries) {
        if (entries.length === 0) return;
        check(
          await db.from("match_events").insert(
            entries.map((entry) => {
              const { type, matchId, ...payload } = entry.event;
              return {
                venue_id: venueId,
                match_id: matchId,
                actor: entry.actor,
                type,
                payload: payload as NonNullable<Json>,
                channel: entry.channel,
              };
            }),
          ),
        );
      },
      async list(venueId, matchId) {
        const rows = data(
          await db
            .from("match_events")
            .select()
            .eq("venue_id", venueId)
            .eq("match_id", matchId)
            .order("seq"),
        );
        return rows.map((row) => ({
          id: row.id,
          venueId: row.venue_id,
          matchId: row.match_id,
          actor: row.actor as "manager",
          type: row.type,
          payload: (row.payload ?? {}) as Record<string, unknown>,
          channel: row.channel,
          createdAt: row.created_at,
        }));
      },
    },
    messages: {
      async append(venueId, entry) {
        check(
          await db.from("message_log").insert({
            venue_id: venueId,
            kind: entry.kind,
            channel: entry.channel,
            recipient_name: entry.recipientName,
            recipient_phone: entry.recipientPhone,
            body: entry.body,
            match_id: entry.matchId,
          }),
        );
      },
      async list(venueId) {
        const rows = data(
          await db.from("message_log").select().eq("venue_id", venueId).order("created_at"),
        );
        return rows.map((row) => ({
          id: row.id,
          venueId: row.venue_id,
          kind: row.kind,
          channel: row.channel,
          recipientName: row.recipient_name,
          recipientPhone: row.recipient_phone,
          body: row.body,
          status: row.status as "prepared",
          matchId: row.match_id,
          createdAt: row.created_at,
        }));
      },
    },
  };
}
