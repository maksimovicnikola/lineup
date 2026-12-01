import {
  acceptByCaptain,
  alternativeSlots,
  cancelLate,
  cancellationPolicy,
  escalateToManager,
  holdsSlot,
  isConfirmedBy,
  matchEnd,
  matchStart,
  opponentId,
  otherSide,
  proposeNewSlot,
  sideOf,
  type CancellationPolicy,
  type MatchChange,
  type Side,
} from "@/domain/matches/match";
import { formatDeadline, playerRequestMessage } from "@/domain/messaging/messages";
import {
  playersForMatch,
  ratingSummary,
  validateRating,
  type WantedPosition,
} from "@/domain/players/free-player";
import { roundWeekStart, totalRounds } from "@/domain/scheduling/season";
import {
  availabilityGrid,
  availabilityKeys,
  sameSlot,
  slotAvailabilityKey,
  weekSlots,
  type SlotRef,
} from "@/domain/scheduling/slots";
import { addDays, localDateOf, type IsoDate } from "@/domain/time/calendar";
import { roundDeadlines, type VenueSettings } from "@/domain/venue/venue-settings";
import { AppError, NotFoundError, requireFound } from "./errors";
import {
  courtName,
  freePlayerOf,
  loadMatch,
  loadPlayer,
  loadRound,
  loadTeam,
  messageSlot,
  nameMap,
} from "./lookups";
import { recordEvents, saveChange } from "./match-changes";
import { prepareMessage } from "./messaging";
import { withTeamNames } from "./players";
import type { Court, Deps, League, MatchRecord, Player, Round, Team, Venue } from "./ports";

type CaptainSession = { team: Team; venue: Venue; league: League; courts: Court[] };

const EXPIRED = "Link više ne važi. Zatražite novi od menadžera balona.";

async function resolveCaptain(deps: Deps, token: string): Promise<CaptainSession> {
  const subject = deps.tokens.verify(token);
  if (!subject || subject.kind !== "captain") throw new NotFoundError(EXPIRED);
  const team = await deps.repos.teams.findById(subject.id);
  if (!team || team.linkVersion !== subject.version) throw new NotFoundError(EXPIRED);
  const [venue, league, courts] = await Promise.all([
    deps.repos.venues.get(team.venueId),
    deps.repos.leagues.get(team.venueId, team.leagueId),
    deps.repos.courts.list(team.venueId),
  ]);
  return {
    team,
    venue: requireFound(venue, EXPIRED),
    league: requireFound(league, EXPIRED),
    courts,
  };
}

function hasEnded(match: MatchRecord, settings: VenueSettings, now: Date): boolean {
  return match.slot !== null && matchEnd(match.slot, settings.matchMinutes) <= now;
}

/** Cancelled and postponed matches drop off the captain's schedule. */
function isScheduled(match: MatchRecord): boolean {
  return match.status !== "cancelled" && match.status !== "postponed";
}

async function sentRounds(deps: Deps, session: CaptainSession): Promise<Map<string, Round>> {
  const rounds = await deps.repos.rounds.list(session.venue.id, { leagueId: session.league.id });
  return new Map(
    rounds.filter((round) => round.status === "sent").map((round) => [round.id, round]),
  );
}

/** The team's matches in published rounds, by round and then by start. */
function scheduleOf(matches: readonly MatchRecord[], rounds: ReadonlyMap<string, Round>) {
  const start = (match: MatchRecord) => (match.slot ? matchStart(match.slot).getTime() : 0);
  return matches
    .flatMap((match) => {
      const round = rounds.get(match.roundId);
      return round && isScheduled(match) ? [{ match, round }] : [];
    })
    .sort((a, b) => a.round.number - b.round.number || start(a.match) - start(b.match));
}

async function leagueTeamNames(deps: Deps, session: CaptainSession) {
  return nameMap(await deps.repos.teams.list(session.venue.id, { leagueId: session.league.id }));
}

export type CaptainMatchView = {
  id: string;
  roundNumber: number;
  side: Side;
  teamName: string;
  opponentName: string;
  slot: SlotRef | null;
  courtName: string | null;
  status: MatchRecord["status"];
  confirmed: boolean;
  opponentConfirmed: boolean;
  proposedSlot: SlotRef | null;
  proposedCourtName: string | null;
  proposedByMe: boolean;
  /** What the captain should do by when, e.g. "Potvrdite do ponedeljka, 7. dec u 20:00". */
  deadline: string;
  policy: CancellationPolicy;
};

function toView(
  deps: Deps,
  session: CaptainSession,
  match: MatchRecord,
  round: Round,
  names: ReadonlyMap<string, string>,
): CaptainMatchView {
  const side = sideOf(match, session.team.id);
  const { settings } = session.venue;
  const deadlines = roundDeadlines(round.weekStart, settings);
  return {
    id: match.id,
    roundNumber: round.number,
    side,
    teamName: session.team.name,
    opponentName: names.get(opponentId(match, session.team.id)) ?? "—",
    slot: match.slot,
    courtName: match.slot ? courtName(session.courts, match.slot) : null,
    status: match.status,
    confirmed: isConfirmedBy(match, side),
    opponentConfirmed: isConfirmedBy(match, otherSide(side)),
    proposedSlot: match.proposedSlot,
    proposedCourtName: match.proposedSlot ? courtName(session.courts, match.proposedSlot) : null,
    proposedByMe: match.proposedBy === side,
    deadline:
      deps.clock.now() < deadlines.confirmBy
        ? `Potvrdite do ${formatDeadline(deadlines.confirmDeadline)}`
        : "Rok za potvrdu je prošao, potvrdite što pre",
    policy: cancellationPolicy(match, deps.clock.now(), settings.freeCancellationHours),
  };
}

export async function captainHome(deps: Deps, token: string) {
  const session = await resolveCaptain(deps, token);
  const [rounds, names, matches] = await Promise.all([
    sentRounds(deps, session),
    leagueTeamNames(deps, session),
    deps.repos.matches.list(session.venue.id, { teamId: session.team.id }),
  ]);
  const now = deps.clock.now();
  const next = scheduleOf(matches, rounds).find(
    ({ match }) => !hasEnded(match, session.venue.settings, now),
  );
  return {
    team: session.team,
    league: session.league,
    venue: session.venue,
    /** False until the captain saves availability once; the first visit starts there. */
    availabilityEntered: session.team.availabilityUpdatedAt !== null,
    next: next ? toView(deps, session, next.match, next.round, names) : null,
  };
}

async function loadCaptainMatch(deps: Deps, token: string, matchId: string) {
  const session = await resolveCaptain(deps, token);
  const match = await loadMatch(deps, session.venue.id, matchId);
  const side = sideOf(match, session.team.id);
  const round = await loadRound(deps, session.venue.id, match.roundId);
  if (round.status !== "sent") throw new AppError("Kolo još nije objavljeno.");
  return { session, match, side, round };
}

function applyAsCaptain(deps: Deps, match: MatchRecord, side: Side, change: MatchChange) {
  return saveChange(deps, match, change, { actor: side, channel: "link" });
}

export async function confirmMatch(deps: Deps, token: string, matchId: string) {
  const { match, side } = await loadCaptainMatch(deps, token, matchId);
  return applyAsCaptain(deps, match, side, acceptByCaptain(match, side));
}

async function slotOptions(deps: Deps, session: CaptainSession, match: MatchRecord, round: Round) {
  const [opponent, week] = await Promise.all([
    loadTeam(deps, session.venue.id, opponentId(match, session.team.id)),
    deps.repos.matches.list(session.venue.id, {
      from: round.weekStart,
      to: addDays(round.weekStart, 6),
    }),
  ]);
  const occupied = week
    .filter((other) => other.id !== match.id && holdsSlot(other.status))
    .flatMap((other) => (other.slot ? [other.slot] : []));
  const availability = new Map([
    [session.team.id, new Set(session.team.availability)],
    [opponent.id, new Set(opponent.availability)],
  ]);
  const candidates = weekSlots(
    round.weekStart,
    session.venue.settings,
    session.courts.map((court) => court.id),
  );
  return alternativeSlots(
    match,
    candidates,
    occupied,
    (teamId, slot) => availability.get(teamId)?.has(slotAvailabilityKey(slot)) ?? false,
    deps.clock.now(),
  );
}

export async function alternativesFor(deps: Deps, token: string, matchId: string) {
  const { session, match, round } = await loadCaptainMatch(deps, token, matchId);
  const [names, slots] = await Promise.all([
    leagueTeamNames(deps, session),
    slotOptions(deps, session, match, round),
  ]);
  return {
    match: toView(deps, session, match, round, names),
    freeHours: session.venue.settings.freeCancellationHours,
    slots: slots.map((slot) => ({ ...slot, courtName: courtName(session.courts, slot) })),
  };
}

export async function proposeSlot(deps: Deps, token: string, matchId: string, slot: SlotRef) {
  const { session, match, side, round } = await loadCaptainMatch(deps, token, matchId);
  const options = await slotOptions(deps, session, match, round);
  if (!options.some((option) => sameSlot(option, slot))) {
    throw new AppError("Taj termin više nije slobodan.");
  }
  const change = proposeNewSlot(
    match,
    side,
    slot,
    deps.clock.now(),
    session.venue.settings.freeCancellationHours,
  );
  return applyAsCaptain(deps, match, side, change);
}

export async function noneFits(deps: Deps, token: string, matchId: string) {
  const { match, side } = await loadCaptainMatch(deps, token, matchId);
  return applyAsCaptain(deps, match, side, escalateToManager(match, side));
}

export async function cancelLateMatch(deps: Deps, token: string, matchId: string, digits: string) {
  const { session, match, side } = await loadCaptainMatch(deps, token, matchId);
  const change = cancelLate(
    match,
    side,
    digits,
    session.team.captainPhone,
    deps.clock.now(),
    session.venue.settings.freeCancellationHours,
  );
  return applyAsCaptain(deps, match, side, change);
}

export async function availabilityFor(deps: Deps, token: string) {
  const session = await resolveCaptain(deps, token);
  const { settings } = session.venue;
  return {
    team: session.team,
    grid: availabilityGrid(settings),
    selected: session.team.availability,
    lock: { weekday: settings.lockWeekday, time: settings.lockTime },
    firstTime: session.team.availabilityUpdatedAt === null,
  };
}

export async function saveAvailability(deps: Deps, token: string, keys: readonly string[]) {
  const session = await resolveCaptain(deps, token);
  const order = availabilityKeys(session.venue.settings);
  const unique = [...new Set(keys)];
  if (unique.some((key) => !order.includes(key))) {
    throw new AppError("Termin nije u rasporedu balona.");
  }
  unique.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return deps.repos.teams.update(session.venue.id, session.team.id, {
    availability: unique,
    availabilityUpdatedAt: deps.clock.now().toISOString(),
  });
}

export async function freePlayersFor(
  deps: Deps,
  token: string,
  matchId: string,
  position: WantedPosition,
) {
  const { session, match, round } = await loadCaptainMatch(deps, token, matchId);
  const slot = match.slot;
  if (!slot) throw new AppError("Meč još nema termin.");
  const [players, ratings, teams] = await Promise.all([
    deps.repos.players.list(session.venue.id),
    deps.repos.ratings.list(session.venue.id),
    deps.repos.teams.list(session.venue.id),
  ]);
  const names = nameMap(teams);
  const view = toView(deps, session, match, round, names);
  const rated = withTeamNames(ratings, names);
  return {
    match: view,
    players: playersForMatch(players, slot.date, position)
      .map((player) => {
        const summary = ratingSummary(rated.filter((rating) => rating.playerId === player.id));
        const message = playerRequest(session, slot, view.opponentName, player, position);
        return {
          id: player.id,
          name: player.name,
          position: player.position,
          average: summary.average,
          count: summary.count,
          lastComment: summary.visibleComments[0] ?? null,
          delivery: deps.channel.prepare(message),
        };
      })
      .sort((a, b) => (b.average ?? 0) - (a.average ?? 0) || b.count - a.count),
  };
}

function playerRequest(
  session: CaptainSession,
  slot: SlotRef,
  opponentName: string,
  player: Pick<Player, "name" | "phone">,
  position: WantedPosition,
) {
  return playerRequestMessage({
    recipient: { name: player.name, phone: player.phone },
    teamName: session.team.name,
    opponentName,
    slot: messageSlot(session.courts, slot),
    position,
  });
}

/** The captain wrote to a free player: the request is logged and the manager sees the search. */
export async function recordPlayerContact(
  deps: Deps,
  token: string,
  matchId: string,
  playerId: string,
  position: WantedPosition,
) {
  const { session, match, side } = await loadCaptainMatch(deps, token, matchId);
  if (!match.slot) throw new AppError("Meč još nema termin.");
  const [player, names] = await Promise.all([
    loadPlayer(deps, session.venue.id, playerId),
    leagueTeamNames(deps, session),
  ]);
  const opponentName = names.get(opponentId(match, session.team.id)) ?? "—";
  const message = playerRequest(session, match.slot, opponentName, player, position);
  await prepareMessage(deps, session.venue.id, message, match.id);
  await recordEvents(
    deps,
    session.venue.id,
    [{ type: "free_player_contacted", matchId: match.id, side, playerId, position }],
    { actor: side, channel: deps.channel.channel },
  );
}

export async function markPlayerFound(
  deps: Deps,
  token: string,
  matchId: string,
  playerId: string,
) {
  const { session, match, side } = await loadCaptainMatch(deps, token, matchId);
  await loadPlayer(deps, session.venue.id, playerId);
  const patch = side === "home" ? { homePlayerId: playerId } : { awayPlayerId: playerId };
  return saveChange(
    deps,
    match,
    { match: patch, events: [{ type: "free_player_found", matchId: match.id, side, playerId }] },
    { actor: side, channel: "link" },
  );
}

export async function ratePlayer(
  deps: Deps,
  token: string,
  matchId: string,
  score: number,
  comment: string,
) {
  const { session, match, side } = await loadCaptainMatch(deps, token, matchId);
  const playerId = freePlayerOf(match, side);
  if (!playerId) throw new AppError("Za ovaj meč nije zabeležen slobodan igrač.");
  if (!hasEnded(match, session.venue.settings, deps.clock.now())) {
    throw new AppError("Ocena je moguća posle meča.");
  }
  const error = validateRating(score, comment);
  if (error) throw new AppError(error);
  return deps.repos.ratings.create(session.venue.id, {
    playerId,
    teamId: session.team.id,
    matchId,
    score,
    comment: comment.trim() || null,
  });
}

export async function ratingTarget(deps: Deps, token: string, matchId: string) {
  const { session, match, side, round } = await loadCaptainMatch(deps, token, matchId);
  const playerId = freePlayerOf(match, side);
  if (!playerId) throw new AppError("Za ovaj meč nije zabeležen slobodan igrač.");
  const [player, names] = await Promise.all([
    loadPlayer(deps, session.venue.id, playerId),
    leagueTeamNames(deps, session),
  ]);
  return { match: toView(deps, session, match, round, names), player };
}

/** Statuses of a match that was played, so its free player can be rated. */
const PLAYED: readonly MatchRecord["status"][] = ["pending", "confirmed"];

export type ScheduleEntry = {
  match: CaptainMatchView;
  toRate: { playerId: string; name: string; position: string } | null;
};

/** The next round after the published ones, while the season lasts. */
function nextRound(
  session: CaptainSession,
  sent: ReadonlyMap<string, Round>,
  teamCount: number,
  now: Date,
): { number: number; expectedOn: IsoDate | null } | null {
  const number = Math.max(0, ...[...sent.values()].map((round) => round.number)) + 1;
  if (number > totalRounds(teamCount, session.league.legs)) return null;
  const { lockAt } = roundDeadlines(
    roundWeekStart(session.league.startDate, number),
    session.venue.settings,
  );
  return { number, expectedOn: lockAt > now ? localDateOf(lockAt) : null };
}

export async function teamSchedule(deps: Deps, token: string) {
  const session = await resolveCaptain(deps, token);
  const [rounds, names, matches, ratings, players] = await Promise.all([
    sentRounds(deps, session),
    leagueTeamNames(deps, session),
    deps.repos.matches.list(session.venue.id, { teamId: session.team.id }),
    deps.repos.ratings.list(session.venue.id, { teamId: session.team.id }),
    deps.repos.players.list(session.venue.id),
  ]);
  const now = deps.clock.now();
  const upcoming: ScheduleEntry[] = [];
  const played: ScheduleEntry[] = [];
  for (const { match, round } of scheduleOf(matches, rounds)) {
    const view = toView(deps, session, match, round, names);
    if (!hasEnded(match, session.venue.settings, now)) {
      upcoming.push({ match: view, toRate: null });
    } else if (PLAYED.includes(match.status)) {
      const playerId = freePlayerOf(match, view.side);
      const player = players.find((candidate) => candidate.id === playerId);
      const rated = ratings.some((rating) => rating.matchId === match.id);
      played.unshift({
        match: view,
        toRate:
          player && !rated
            ? { playerId: player.id, name: player.name, position: player.position }
            : null,
      });
    }
  }
  return {
    team: session.team,
    league: session.league,
    upcoming,
    played,
    nextRound: nextRound(session, rounds, names.size, now),
  };
}
