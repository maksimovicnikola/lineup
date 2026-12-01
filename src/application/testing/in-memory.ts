import { DEFAULT_SETTINGS } from "@/domain/venue/venue-settings";
import type { NeutralMessage } from "@/domain/messaging/messages";
import type {
  ChannelAdapter,
  Clock,
  Court,
  Deps,
  League,
  LinkSubject,
  LinkTokens,
  MatchEventRecord,
  MatchRecord,
  MessageLogEntry,
  Player,
  RatingRecord,
  Repositories,
  Round,
  SlotRental,
  Team,
  Venue,
} from "../ports";

/** In-memory adapters for use case tests. Same contract as the Supabase repositories. */
class InMemoryDb {
  venues: Venue[] = [];
  managers: { venueId: string; userId: string }[] = [];
  courts: Court[] = [];
  leagues: League[] = [];
  teams: Team[] = [];
  rounds: Round[] = [];
  matches: MatchRecord[] = [];
  players: Player[] = [];
  ratings: RatingRecord[] = [];
  events: MatchEventRecord[] = [];
  messages: MessageLogEntry[] = [];
  rentals: SlotRental[] = [];
  private sequence = 0;
  private tick = 0;
  /** Set by the test context so stored timestamps follow the fake clock. */
  now: (() => Date) | null = null;

  id(prefix: string): string {
    this.sequence += 1;
    return `${prefix}-${this.sequence}`;
  }

  timestamp(): string {
    if (this.now) return this.now().toISOString();
    this.tick += 1;
    return new Date(Date.UTC(2026, 0, 1, 0, 0, this.tick)).toISOString();
  }
}

function must<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`${what} ne postoji.`);
  return value;
}

/** Like a database, reads return copies, so code cannot rely on getting the same object back. */
function copy<T>(value: T): T {
  return structuredClone(value);
}

function inMemoryRepositories(db: InMemoryDb): Repositories {
  return {
    venues: {
      async get(venueId) {
        return copy(db.venues.find((venue) => venue.id === venueId) ?? null);
      },
      async bySlug(slug) {
        return copy(db.venues.find((venue) => venue.slug === slug) ?? null);
      },
      async managedBy(userId) {
        const membership = db.managers.find((manager) => manager.userId === userId);
        return copy(db.venues.find((venue) => venue.id === membership?.venueId) ?? null);
      },
      async create(input, managerId) {
        if (db.venues.some((venue) => venue.slug === input.slug)) {
          throw new Error("Balon sa tim nazivom se upravo prijavio. Pokušajte ponovo.");
        }
        const venue: Venue = {
          ...input,
          id: db.id("venue"),
          settings: DEFAULT_SETTINGS,
          settingsSavedAt: null,
          setupCompleted: false,
          publicSlots: false,
          contactPhone: null,
        };
        db.venues.push(venue);
        db.managers.push({ venueId: venue.id, userId: managerId });
        return copy(venue);
      },
      async update(venueId, patch) {
        const index = db.venues.findIndex((venue) => venue.id === venueId);
        const next = { ...must(db.venues[index], "Balon"), ...patch };
        db.venues[index] = next;
        return copy(next);
      },
    },
    courts: {
      async list(venueId) {
        return copy(
          db.courts
            .filter((court) => court.venueId === venueId)
            .sort((a, b) => a.position - b.position),
        );
      },
      async replace(venueId, names) {
        const existing = db.courts.filter((court) => court.venueId === venueId);
        const kept = names.map((name, index) => {
          const position = index + 1;
          const court = existing.find((candidate) => candidate.position === position);
          return court ? { ...court, name } : { id: db.id("court"), venueId, name, position };
        });
        db.courts = [...db.courts.filter((court) => court.venueId !== venueId), ...kept];
        return copy(kept);
      },
    },
    leagues: {
      async list(venueId) {
        return copy(
          db.leagues
            .filter((league) => league.venueId === venueId)
            .sort((a, b) => a.name.localeCompare(b.name, "sr")),
        );
      },
      async get(venueId, leagueId) {
        return copy(db.leagues.find((l) => l.venueId === venueId && l.id === leagueId) ?? null);
      },
      async create(venueId, league) {
        if (db.leagues.some((l) => l.venueId === venueId && l.name === league.name)) {
          throw new Error("Liga sa tim nazivom već postoji.");
        }
        const created = { ...league, id: db.id("league"), venueId, createdAt: db.timestamp() };
        db.leagues.push(created);
        return copy(created);
      },
    },
    teams: {
      async list(venueId, filter) {
        return copy(
          db.teams.filter(
            (team) =>
              team.venueId === venueId && (!filter?.leagueId || team.leagueId === filter.leagueId),
          ),
        );
      },
      async get(venueId, teamId) {
        return copy(
          db.teams.find((team) => team.venueId === venueId && team.id === teamId) ?? null,
        );
      },
      async findById(teamId) {
        return copy(db.teams.find((team) => team.id === teamId) ?? null);
      },
      async createMany(venueId, teams) {
        const created = teams.map((team) => ({
          id: db.id("team"),
          venueId,
          leagueId: team.leagueId,
          name: team.name,
          captainName: team.captainName,
          captainPhone: team.phone,
          linkVersion: 1,
          availability: [],
          availabilityUpdatedAt: null,
          createdAt: db.timestamp(),
        }));
        db.teams.push(...created);
        return copy(created);
      },
      async update(venueId, teamId, patch) {
        const index = db.teams.findIndex((t) => t.venueId === venueId && t.id === teamId);
        const next = { ...must(db.teams[index], "Ekipa"), ...patch };
        db.teams[index] = next;
        return copy(next);
      },
    },
    rounds: {
      async list(venueId, filter) {
        return copy(
          db.rounds
            .filter(
              (round) =>
                round.venueId === venueId &&
                (!filter?.leagueId || round.leagueId === filter.leagueId),
            )
            .sort((a, b) => a.number - b.number),
        );
      },
      async get(venueId, roundId) {
        return copy(db.rounds.find((r) => r.venueId === venueId && r.id === roundId) ?? null);
      },
      async byNumber(venueId, leagueId, number) {
        return copy(
          db.rounds.find(
            (r) => r.venueId === venueId && r.leagueId === leagueId && r.number === number,
          ) ?? null,
        );
      },
      async create(venueId, round) {
        const created = { ...round, id: db.id("round"), venueId, sentAt: null };
        db.rounds.push(created);
        return copy(created);
      },
      async update(venueId, roundId, patch) {
        const index = db.rounds.findIndex((r) => r.venueId === venueId && r.id === roundId);
        const next = { ...must(db.rounds[index], "Kolo"), ...patch };
        db.rounds[index] = next;
        return copy(next);
      },
      async delete(venueId, roundId) {
        db.rounds = db.rounds.filter((r) => !(r.venueId === venueId && r.id === roundId));
        db.matches = db.matches.filter((m) => !(m.venueId === venueId && m.roundId === roundId));
      },
    },
    matches: {
      async list(venueId, filter) {
        return copy(
          db.matches.filter(
            (match) =>
              match.venueId === venueId &&
              (!filter.roundId || match.roundId === filter.roundId) &&
              (!filter.leagueId || match.leagueId === filter.leagueId) &&
              (!filter.teamId ||
                match.homeTeamId === filter.teamId ||
                match.awayTeamId === filter.teamId) &&
              (!filter.from || (match.slot !== null && match.slot.date >= filter.from)) &&
              (!filter.to || (match.slot !== null && match.slot.date <= filter.to)),
          ),
        );
      },
      async get(venueId, matchId) {
        return copy(db.matches.find((m) => m.venueId === venueId && m.id === matchId) ?? null);
      },
      async replaceForRound(venueId, roundId, matches) {
        db.matches = db.matches.filter((m) => !(m.venueId === venueId && m.roundId === roundId));
        const created = matches.map((match) => ({ ...match, id: db.id("match") }));
        db.matches.push(...created);
        return copy(created);
      },
      async save(match) {
        const index = db.matches.findIndex((m) => m.id === match.id);
        must(db.matches[index], "Meč");
        db.matches[index] = copy(match);
        return copy(match);
      },
    },
    players: {
      async list(venueId) {
        return copy(db.players.filter((player) => player.venueId === venueId));
      },
      async get(venueId, playerId) {
        return copy(db.players.find((p) => p.venueId === venueId && p.id === playerId) ?? null);
      },
      async findById(playerId) {
        return copy(db.players.find((player) => player.id === playerId) ?? null);
      },
      async findByPhone(venueId, phone) {
        return copy(db.players.find((p) => p.venueId === venueId && p.phone === phone) ?? null);
      },
      async create(venueId, player) {
        const created = {
          ...player,
          id: db.id("player"),
          venueId,
          active: true,
          linkVersion: 1,
          createdAt: db.timestamp(),
        };
        db.players.push(created);
        return copy(created);
      },
      async update(venueId, playerId, patch) {
        const index = db.players.findIndex((p) => p.venueId === venueId && p.id === playerId);
        const next = { ...must(db.players[index], "Igrač"), ...patch };
        db.players[index] = next;
        return copy(next);
      },
    },
    ratings: {
      async list(venueId, filter) {
        return copy(
          db.ratings.filter(
            (rating) =>
              rating.venueId === venueId &&
              (!filter?.playerId || rating.playerId === filter.playerId) &&
              (!filter?.teamId || rating.teamId === filter.teamId),
          ),
        );
      },
      async create(venueId, rating) {
        if (
          db.ratings.some(
            (r) =>
              r.playerId === rating.playerId &&
              r.matchId === rating.matchId &&
              r.teamId === rating.teamId,
          )
        ) {
          throw new Error("Igrač je već ocenjen za ovaj meč.");
        }
        const created = {
          ...rating,
          id: db.id("rating"),
          venueId,
          hidden: false,
          createdAt: db.timestamp(),
        };
        db.ratings.push(created);
        return copy(created);
      },
      async setHidden(venueId, ratingId, hidden) {
        const rating = must(
          db.ratings.find((r) => r.venueId === venueId && r.id === ratingId),
          "Ocena",
        );
        rating.hidden = hidden;
      },
    },
    events: {
      async append(venueId, entries) {
        for (const entry of entries) {
          const { type, matchId, ...payload } = entry.event;
          db.events.push({
            id: db.id("event"),
            venueId,
            matchId,
            actor: entry.actor,
            type,
            payload,
            channel: entry.channel,
            createdAt: entry.at.toISOString(),
          });
        }
      },
      async list(venueId, matchIds) {
        return copy(db.events.filter((e) => e.venueId === venueId && matchIds.includes(e.matchId)));
      },
    },
    messages: {
      async append(venueId, entry) {
        db.messages.push({
          ...entry,
          id: db.id("message"),
          venueId,
          status: "prepared",
          createdAt: db.timestamp(),
        });
      },
    },
    rentals: {
      async list(venueId, range) {
        return copy(
          db.rentals
            .filter(
              (rental) =>
                rental.venueId === venueId && rental.date >= range.from && rental.date <= range.to,
            )
            .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)),
        );
      },
      async create(venueId, input) {
        const taken = db.rentals.some(
          (rental) =>
            rental.venueId === venueId &&
            rental.date === input.date &&
            rental.time === input.time &&
            rental.courtId === input.courtId,
        );
        if (taken) throw new Error("Termin je već iznajmljen.");
        const rental: SlotRental = { ...input, id: db.id("rental"), venueId };
        db.rentals.push(rental);
        return copy(rental);
      },
      async delete(venueId, rentalId) {
        db.rentals = db.rentals.filter(
          (rental) => !(rental.venueId === venueId && rental.id === rentalId),
        );
      },
    },
  };
}

export class FixedClock implements Clock {
  constructor(private current: Date) {}
  now() {
    return this.current;
  }
  set(date: Date) {
    this.current = date;
  }
}

/** Readable, unsigned tokens for tests: "captain:team-1:1". */
class PlainTokens implements LinkTokens {
  sign(subject: LinkSubject) {
    return `${subject.kind}:${subject.id}:${subject.version}`;
  }
  verify(token: string): LinkSubject | null {
    const [kind, id, version] = token.split(":");
    if ((kind !== "captain" && kind !== "player") || !id || !version) return null;
    return { kind, id, version: Number(version) };
  }
}

class RecordingChannel implements ChannelAdapter {
  readonly channel = "test";
  readonly label = "Test";
  prepared: NeutralMessage[] = [];
  prepare(message: NeutralMessage) {
    this.prepared.push(message);
    return { channel: this.channel, channelLabel: this.label, url: null, text: message.body };
  }
  prepareBroadcast(text: string) {
    return { channel: this.channel, channelLabel: this.label, url: null, text };
  }
}

export type TestContext = {
  db: InMemoryDb;
  deps: Deps;
  clock: FixedClock;
  channel: RecordingChannel;
  venue: Venue;
};

export function createTestContext(now = new Date("2026-11-30T09:00:00Z")): TestContext {
  const db = new InMemoryDb();
  const venue: Venue = {
    id: db.id("venue"),
    name: "Balon Liman",
    city: "Novi Sad",
    slug: "balon-liman",
    settings: DEFAULT_SETTINGS,
    settingsSavedAt: "2026-11-01T10:00:00.000Z",
    setupCompleted: true,
    publicSlots: false,
    contactPhone: null,
  };
  db.venues.push(venue);
  const clock = new FixedClock(now);
  db.now = () => clock.now();
  const channel = new RecordingChannel();
  return {
    db,
    clock,
    channel,
    venue,
    deps: {
      repos: inMemoryRepositories(db),
      clock,
      tokens: new PlainTokens(),
      channel,
      baseUrl: "https://lineup.test",
    },
  };
}
