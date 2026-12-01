import type {
  CourtRepository,
  LeagueRepository,
  MatchEventRepository,
  MatchRepository,
  MessageLogRepository,
  PlayerRepository,
  RatingRepository,
  RentalRepository,
  Repositories,
  RoundRepository,
  TeamRepository,
  VenueRepository,
} from "@/application/ports";
import { managedVenueId, type LineupClient } from "./client";
import {
  matchRow,
  settingsJson,
  toCourt,
  toEvent,
  toLeague,
  toMatch,
  toPlayer,
  toRating,
  toRental,
  toRound,
  toTeam,
  toVenue,
} from "./mappers";
import { allPages, check, chunks, optional, required } from "./results";

function venues(db: LineupClient): VenueRepository {
  return {
    async get(venueId) {
      const row = optional(await db.from("venues").select().eq("id", venueId).maybeSingle());
      return row ? toVenue(row) : null;
    },
    async bySlug(slug) {
      const row = optional(await db.from("venues").select().eq("slug", slug).maybeSingle());
      return row ? toVenue(row) : null;
    },
    async managedBy(userId) {
      const venueId = await managedVenueId(db, userId);
      return venueId ? this.get(venueId) : null;
    },
    async create(venue, managerId) {
      const row = required(await db.from("venues").insert(venue).select().single());
      const member = await db
        .from("venue_members")
        .insert({ venue_id: row.id, user_id: managerId });
      if (member.error) {
        check(await db.from("venues").delete().eq("id", row.id));
        check(member);
      }
      return toVenue(row);
    },
    async update(venueId, patch) {
      const row = required(
        await db
          .from("venues")
          .update({
            name: patch.name,
            city: patch.city,
            settings: patch.settings && settingsJson(patch.settings),
            settings_saved_at: patch.settingsSavedAt,
            setup_completed: patch.setupCompleted,
            public_slots: patch.publicSlots,
            contact_phone: patch.contactPhone,
          })
          .eq("id", venueId)
          .select()
          .single(),
      );
      return toVenue(row);
    },
  };
}

function courts(db: LineupClient): CourtRepository {
  return {
    async list(venueId) {
      const rows = required(
        await db.from("courts").select().eq("venue_id", venueId).order("position"),
      );
      return rows.map(toCourt);
    },
    async replace(venueId, names) {
      check(await db.from("courts").delete().eq("venue_id", venueId).gt("position", names.length));
      const rows = required(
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
  };
}

function leagues(db: LineupClient): LeagueRepository {
  return {
    async list(venueId) {
      const rows = required(
        await db.from("leagues").select().eq("venue_id", venueId).order("name"),
      );
      return rows.map(toLeague);
    },
    async get(venueId, leagueId) {
      const row = optional(
        await db.from("leagues").select().eq("venue_id", venueId).eq("id", leagueId).maybeSingle(),
      );
      return row ? toLeague(row) : null;
    },
    async create(venueId, league) {
      const row = required(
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
  };
}

function teams(db: LineupClient): TeamRepository {
  return {
    async list(venueId, filter) {
      let query = db.from("teams").select().eq("venue_id", venueId);
      if (filter?.leagueId) query = query.eq("league_id", filter.leagueId);
      return required(await query.order("seq")).map(toTeam);
    },
    async get(venueId, teamId) {
      const row = optional(
        await db.from("teams").select().eq("venue_id", venueId).eq("id", teamId).maybeSingle(),
      );
      return row ? toTeam(row) : null;
    },
    async findById(teamId) {
      const row = optional(await db.from("teams").select().eq("id", teamId).maybeSingle());
      return row ? toTeam(row) : null;
    },
    async createMany(venueId, newTeams) {
      const rows = required(
        await db
          .from("teams")
          .insert(
            newTeams.map((team) => ({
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
      const row = required(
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
  };
}

function rounds(db: LineupClient): RoundRepository {
  return {
    async list(venueId, filter) {
      let query = db.from("rounds").select().eq("venue_id", venueId);
      if (filter?.leagueId) query = query.eq("league_id", filter.leagueId);
      return required(await query.order("number")).map(toRound);
    },
    async get(venueId, roundId) {
      const row = optional(
        await db.from("rounds").select().eq("venue_id", venueId).eq("id", roundId).maybeSingle(),
      );
      return row ? toRound(row) : null;
    },
    async byNumber(venueId, leagueId, number) {
      const row = optional(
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
      const row = required(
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
      const row = required(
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
    async delete(venueId, roundId) {
      check(await db.from("rounds").delete().eq("venue_id", venueId).eq("id", roundId));
    },
  };
}

function matches(db: LineupClient): MatchRepository {
  return {
    async list(venueId, filter) {
      const rows = await allPages((from, to) => {
        let query = db.from("matches").select().eq("venue_id", venueId);
        if (filter.roundId) query = query.eq("round_id", filter.roundId);
        if (filter.leagueId) query = query.eq("league_id", filter.leagueId);
        if (filter.teamId) {
          query = query.or(`home_team_id.eq.${filter.teamId},away_team_id.eq.${filter.teamId}`);
        }
        if (filter.from) query = query.gte("slot_date", filter.from);
        if (filter.to) query = query.lte("slot_date", filter.to);
        return query
          .order("slot_date", { nullsFirst: false })
          .order("slot_time", { nullsFirst: false })
          .order("created_at")
          .order("id")
          .range(from, to);
      });
      return rows.map(toMatch);
    },
    async get(venueId, matchId) {
      const row = optional(
        await db.from("matches").select().eq("venue_id", venueId).eq("id", matchId).maybeSingle(),
      );
      return row ? toMatch(row) : null;
    },
    async replaceForRound(venueId, roundId, newMatches) {
      check(await db.from("matches").delete().eq("venue_id", venueId).eq("round_id", roundId));
      if (newMatches.length === 0) return [];
      const rows = required(await db.from("matches").insert(newMatches.map(matchRow)).select());
      return rows.map(toMatch);
    },
    async save(match) {
      const row = required(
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
  };
}

function players(db: LineupClient): PlayerRepository {
  return {
    async list(venueId) {
      const rows = required(
        await db.from("free_players").select().eq("venue_id", venueId).order("created_at"),
      );
      return rows.map(toPlayer);
    },
    async get(venueId, playerId) {
      const row = optional(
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
      const row = optional(await db.from("free_players").select().eq("id", playerId).maybeSingle());
      return row ? toPlayer(row) : null;
    },
    async findByPhone(venueId, phone) {
      const row = optional(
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
      const row = required(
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
      const row = required(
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
  };
}

function ratings(db: LineupClient): RatingRepository {
  return {
    async list(venueId, filter) {
      const rows = await allPages((from, to) => {
        let query = db.from("ratings").select().eq("venue_id", venueId);
        if (filter?.playerId) query = query.eq("player_id", filter.playerId);
        if (filter?.teamId) query = query.eq("team_id", filter.teamId);
        return query.order("created_at").order("id").range(from, to);
      });
      return rows.map(toRating);
    },
    async create(venueId, rating) {
      const row = required(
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
      check(await db.from("ratings").update({ hidden }).eq("venue_id", venueId).eq("id", ratingId));
    },
  };
}

function events(db: LineupClient): MatchEventRepository {
  return {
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
              payload,
              channel: entry.channel,
              created_at: entry.at.toISOString(),
            };
          }),
        ),
      );
    },
    async list(venueId, matchIds) {
      const batches = await Promise.all(
        chunks([...new Set(matchIds)]).map((ids) =>
          allPages((from, to) =>
            db
              .from("match_events")
              .select()
              .eq("venue_id", venueId)
              .in("match_id", ids)
              .order("seq")
              .range(from, to),
          ),
        ),
      );
      // A match's events are all in one batch, so sorting by seq keeps each history in order.
      return batches
        .flat()
        .sort((a, b) => a.seq - b.seq)
        .map(toEvent);
    },
  };
}

function messages(db: LineupClient): MessageLogRepository {
  return {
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
  };
}

function rentals(db: LineupClient): RentalRepository {
  return {
    async list(venueId, range) {
      const rows = required(
        await db
          .from("slot_rentals")
          .select()
          .eq("venue_id", venueId)
          .gte("slot_date", range.from)
          .lte("slot_date", range.to)
          .order("slot_date")
          .order("slot_time"),
      );
      return rows.map(toRental);
    },
    async create(venueId, rental) {
      const row = required(
        await db
          .from("slot_rentals")
          .insert({
            venue_id: venueId,
            court_id: rental.courtId,
            slot_date: rental.date,
            slot_time: rental.time,
            note: rental.note,
          })
          .select()
          .single(),
      );
      return toRental(row);
    },
    async delete(venueId, rentalId) {
      check(await db.from("slot_rentals").delete().eq("venue_id", venueId).eq("id", rentalId));
    },
  };
}

export function supabaseRepositories(db: LineupClient): Repositories {
  return {
    venues: venues(db),
    courts: courts(db),
    leagues: leagues(db),
    teams: teams(db),
    rounds: rounds(db),
    matches: matches(db),
    players: players(db),
    ratings: ratings(db),
    events: events(db),
    messages: messages(db),
    rentals: rentals(db),
  };
}
