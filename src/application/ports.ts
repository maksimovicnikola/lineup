import type { Match, MatchEvent, Side } from "@/domain/matches/match";
import type { MatchResult, ResultEvent } from "@/domain/matches/result";
import type { NeutralMessage } from "@/domain/messaging/messages";
import type { FreePlayer, SignupValue, WantedPosition } from "@/domain/players/free-player";
import type { Legs } from "@/domain/scheduling/season";
import type { AvailabilityKey, SlotRef } from "@/domain/scheduling/slots";
import type { PhoneNumber } from "@/domain/teams/phone";
import type { NewTeam } from "@/domain/teams/team-import";
import type { IsoDate } from "@/domain/time/calendar";
import type { VenueSettings } from "@/domain/venue/venue-settings";

export type Venue = {
  id: string;
  name: string;
  city: string;
  slug: string;
  settings: VenueSettings;
  /** When the manager last saved slot settings; null until the setup step is done. */
  settingsSavedAt: string | null;
  setupCompleted: boolean;
  /** Free slots are on the public page; the venue's Viber number is then required. */
  publicSlots: boolean;
  contactPhone: PhoneNumber | null;
};

/** A slot the manager gave to someone outside the leagues; no league match can take it. */
export type SlotRental = SlotRef & { id: string; venueId: string; note: string };

export type Court = { id: string; venueId: string; name: string; position: number };

export type League = {
  id: string;
  venueId: string;
  name: string;
  legs: Legs;
  /** Ponedeljak nedelje u kojoj se igra kolo 1. */
  startDate: IsoDate;
  createdAt: string;
};

export type Team = {
  id: string;
  venueId: string;
  leagueId: string;
  name: string;
  captainName: string;
  captainPhone: string;
  linkVersion: number;
  availability: AvailabilityKey[];
  availabilityUpdatedAt: string | null;
  createdAt: string;
};

export type RoundStatus = "draft" | "sent";

export type Round = {
  id: string;
  venueId: string;
  leagueId: string;
  number: number;
  weekStart: IsoDate;
  status: RoundStatus;
  sentAt: string | null;
};

export type MatchRecord = Match & {
  venueId: string;
  depositUsed: boolean;
  homePlayerId: string | null;
  awayPlayerId: string | null;
  result: MatchResult | null;
};

export type NewMatch = Omit<MatchRecord, "id">;

export type Player = FreePlayer & { venueId: string; linkVersion: number; createdAt: string };

export type RatingRecord = {
  id: string;
  venueId: string;
  playerId: string;
  teamId: string;
  matchId: string;
  score: number;
  comment: string | null;
  hidden: boolean;
  createdAt: string;
};

export type Actor = "manager" | Side | "system";

/** Steps the manager takes outside the match rules; they still belong in the match history. */
export type ManagerEvent =
  { type: "proposal_forwarded"; matchId: string } | { type: "deposit_used"; matchId: string };

/** A captain looking for a free player: who was asked, and who comes. */
export type CaptainEvent =
  | {
      type: "free_player_contacted";
      matchId: string;
      side: Side;
      playerId: string;
      position: WantedPosition;
    }
  | { type: "free_player_found"; matchId: string; side: Side; playerId: string };

export type HistoryEvent = MatchEvent | ManagerEvent | CaptainEvent | ResultEvent;

export type MatchEventRecord = {
  id: string;
  venueId: string;
  matchId: string;
  actor: Actor;
  type: string;
  payload: Record<string, unknown>;
  channel: string;
  createdAt: string;
};

export type MessageLogEntry = {
  id: string;
  venueId: string;
  kind: string;
  channel: string;
  recipientName: string;
  recipientPhone: string | null;
  body: string;
  status: "prepared" | "sent" | "failed";
  matchId: string | null;
  createdAt: string;
};

/**
 * Every repository method takes the venue id so the composition root can bind one client per
 * request and RLS can still reject a request that crosses venues.
 */
export interface VenueRepository {
  get(venueId: string): Promise<Venue | null>;
  bySlug(slug: string): Promise<Venue | null>;
  /** The venue the user manages; the oldest membership wins when there are several. */
  managedBy(userId: string): Promise<Venue | null>;
  /** A new venue with the user as its manager. */
  create(venue: Pick<Venue, "name" | "city" | "slug">, managerId: string): Promise<Venue>;
  update(
    venueId: string,
    patch: Partial<
      Pick<
        Venue,
        | "name"
        | "city"
        | "settings"
        | "settingsSavedAt"
        | "setupCompleted"
        | "publicSlots"
        | "contactPhone"
      >
    >,
  ): Promise<Venue>;
}

export interface RentalRepository {
  /** Rentals from `from` to `to`, both included. */
  list(venueId: string, range: { from: IsoDate; to: IsoDate }): Promise<SlotRental[]>;
  create(venueId: string, rental: SlotRef & { note: string }): Promise<SlotRental>;
  delete(venueId: string, rentalId: string): Promise<void>;
}

export interface CourtRepository {
  list(venueId: string): Promise<Court[]>;
  /** Keeps courts by position, renames them, adds new ones and removes the rest. */
  replace(venueId: string, names: readonly string[]): Promise<Court[]>;
}

export interface LeagueRepository {
  list(venueId: string): Promise<League[]>;
  get(venueId: string, leagueId: string): Promise<League | null>;
  create(venueId: string, league: Pick<League, "name" | "legs" | "startDate">): Promise<League>;
}

export type TeamPatch = Partial<
  Pick<
    Team,
    | "name"
    | "captainName"
    | "captainPhone"
    | "linkVersion"
    | "availability"
    | "availabilityUpdatedAt"
  >
>;

export interface TeamRepository {
  /** In insertion order; round robin pairing depends on a stable order. */
  list(venueId: string, filter?: { leagueId?: string }): Promise<Team[]>;
  get(venueId: string, teamId: string): Promise<Team | null>;
  /** Used by link flows, where the venue is known only after the team is found. */
  findById(teamId: string): Promise<Team | null>;
  createMany(venueId: string, teams: readonly NewTeam[]): Promise<Team[]>;
  update(venueId: string, teamId: string, patch: TeamPatch): Promise<Team>;
}

export interface RoundRepository {
  list(venueId: string, filter?: { leagueId?: string }): Promise<Round[]>;
  get(venueId: string, roundId: string): Promise<Round | null>;
  byNumber(venueId: string, leagueId: string, number: number): Promise<Round | null>;
  create(venueId: string, round: Omit<Round, "id" | "venueId" | "sentAt">): Promise<Round>;
  update(
    venueId: string,
    roundId: string,
    patch: Partial<Pick<Round, "status" | "sentAt">>,
  ): Promise<Round>;
  /** Removes the round together with its matches. */
  delete(venueId: string, roundId: string): Promise<void>;
}

export interface MatchRepository {
  list(
    venueId: string,
    filter: { roundId?: string; leagueId?: string; teamId?: string; from?: IsoDate; to?: IsoDate },
  ): Promise<MatchRecord[]>;
  get(venueId: string, matchId: string): Promise<MatchRecord | null>;
  /** Replaces every match of a draft round. */
  replaceForRound(
    venueId: string,
    roundId: string,
    matches: readonly NewMatch[],
  ): Promise<MatchRecord[]>;
  save(match: MatchRecord): Promise<MatchRecord>;
}

export interface PlayerRepository {
  list(venueId: string): Promise<Player[]>;
  get(venueId: string, playerId: string): Promise<Player | null>;
  findById(playerId: string): Promise<Player | null>;
  findByPhone(venueId: string, phone: string): Promise<Player | null>;
  create(venueId: string, player: SignupValue): Promise<Player>;
  update(
    venueId: string,
    playerId: string,
    patch: Partial<Pick<Player, "name" | "position" | "weekdays" | "active" | "linkVersion">>,
  ): Promise<Player>;
}

export interface RatingRepository {
  list(venueId: string, filter?: { playerId?: string; teamId?: string }): Promise<RatingRecord[]>;
  create(
    venueId: string,
    rating: Pick<RatingRecord, "playerId" | "teamId" | "matchId" | "score" | "comment">,
  ): Promise<RatingRecord>;
  setHidden(venueId: string, ratingId: string, hidden: boolean): Promise<void>;
}

export interface MatchEventRepository {
  /** `at` comes from the app clock, the same clock deadlines are measured with. */
  append(
    venueId: string,
    entries: readonly { actor: Actor; event: HistoryEvent; channel: string; at: Date }[],
  ): Promise<void>;
  /** History of the given matches, oldest first. */
  list(venueId: string, matchIds: readonly string[]): Promise<MatchEventRecord[]>;
}

export interface MessageLogRepository {
  append(
    venueId: string,
    entry: Omit<MessageLogEntry, "id" | "venueId" | "createdAt" | "status">,
  ): Promise<void>;
}

export type Repositories = {
  venues: VenueRepository;
  courts: CourtRepository;
  leagues: LeagueRepository;
  teams: TeamRepository;
  rounds: RoundRepository;
  matches: MatchRepository;
  players: PlayerRepository;
  ratings: RatingRepository;
  events: MatchEventRepository;
  messages: MessageLogRepository;
  rentals: RentalRepository;
};

export interface Clock {
  now(): Date;
}

export type LinkSubject = { kind: "captain" | "player"; id: string; version: number };

export interface LinkTokens {
  sign(subject: LinkSubject): string;
  verify(token: string): LinkSubject | null;
}

/** What the person has to do to send a message through the channel. */
export type PreparedDelivery = {
  channel: string;
  channelLabel: string;
  /** Deep link that opens the app (for example a Viber chat); null when there is none. */
  url: string | null;
  /** Text to copy when the channel cannot prefill it. */
  text: string;
};

/**
 * One adapter per channel. The pilot ships a manual Viber adapter; an API adapter (WhatsApp
 * Business, SMS, push) would deliver directly and return no url.
 */
export interface ChannelAdapter {
  readonly channel: string;
  readonly label: string;
  prepare(message: NeutralMessage): PreparedDelivery;
  /** For a group announcement: opens the app's share picker with the text. */
  prepareBroadcast(text: string): PreparedDelivery;
}

export type Deps = {
  repos: Repositories;
  clock: Clock;
  tokens: LinkTokens;
  channel: ChannelAdapter;
  /** Absolute base URL for links that leave the app, e.g. https://lineup.rs */
  baseUrl: string;
};
