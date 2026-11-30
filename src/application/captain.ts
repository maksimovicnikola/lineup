import {
  acceptByCaptain,
  alternativeSlots,
  cancelLate,
  cancellationPolicy,
  escalateToManager,
  isConfirmedBy,
  matchStart,
  opponentId,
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
import {
  availabilityGrid,
  availabilityKey,
  sameSlot,
  slotAvailabilityKey,
  weekSlots,
  type SlotRef,
} from "@/domain/scheduling/slots";
import { addDays, type IsoDate } from "@/domain/time/calendar";
import { roundDeadlines, type VenueSettings } from "@/domain/venue/venue-settings";
import { AppError, NotFoundError, requireFound } from "./errors";
import type {
  Court,
  Deps,
  League,
  MatchRecord,
  PreparedDelivery,
  Round,
  Team,
  Venue,
} from "./ports";

export function captainLink(deps: Deps, team: Pick<Team, "id" | "linkVersion">): string {
  const token = deps.tokens.sign({ kind: "captain", id: team.id, version: team.linkVersion });
  return `${deps.baseUrl}/k/${token}`;
}

type CaptainSession = { team: Team; venue: Venue; league: League; courts: Court[] };

const EXPIRED = "Link više ne važi. Zatražite novi od menadžera balona.";

export async function resolveCaptain(deps: Deps, token: string): Promise<CaptainSession> {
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

function matchEnd(match: MatchRecord, settings: VenueSettings): number | null {
  return match.slot ? matchStart(match.slot).getTime() + settings.matchMinutes * 60_000 : null;
}

async function sentRounds(deps: Deps, session: CaptainSession): Promise<Map<string, Round>> {
  const rounds = await deps.repos.rounds.list(session.venue.id, { leagueId: session.league.id });
  return new Map(
    rounds.filter((round) => round.status === "sent").map((round) => [round.id, round]),
  );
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
  deadline: string;
  policy: CancellationPolicy;
};

async function teamNames(deps: Deps, session: CaptainSession) {
  const teams = await deps.repos.teams.list(session.venue.id, { leagueId: session.league.id });
  return new Map(teams.map((team) => [team.id, team.name]));
}

function courtName(courts: readonly Court[], slot: SlotRef | null) {
  return slot ? (courts.find((court) => court.id === slot.courtId)?.name ?? null) : null;
}

function toView(
  deps: Deps,
  session: CaptainSession,
  match: MatchRecord,
  round: Round,
  names: Map<string, string>,
): CaptainMatchView {
  const side = sideOf(match, session.team.id);
  const deadlines = roundDeadlines(round.weekStart, session.venue.settings);
  return {
    id: match.id,
    roundNumber: round.number,
    side,
    teamName: session.team.name,
    opponentName: names.get(opponentId(match, session.team.id)) ?? "—",
    slot: match.slot,
    courtName: courtName(session.courts, match.slot),
    status: match.status,
    confirmed: isConfirmedBy(match, side),
    opponentConfirmed: isConfirmedBy(match, side === "home" ? "away" : "home"),
    proposedSlot: match.proposedSlot,
    proposedCourtName: courtName(session.courts, match.proposedSlot),
    proposedByMe: match.proposedBy === side,
    deadline: formatDeadline({ date: deadlines.confirmByDate, time: deadlines.confirmByTime }),
    policy: cancellationPolicy(
      match,
      deps.clock.now(),
      session.venue.settings.freeCancellationHours,
    ),
  };
}

const UPCOMING: readonly MatchRecord["status"][] = [
  "pending",
  "confirmed",
  "reschedule_proposed",
  "needs_decision",
  "late_cancelled",
];

export async function captainHome(deps: Deps, token: string) {
  const session = await resolveCaptain(deps, token);
  const [rounds, names, matches] = await Promise.all([
    sentRounds(deps, session),
    teamNames(deps, session),
    deps.repos.matches.list(session.venue.id, { teamId: session.team.id }),
  ]);
  const now = deps.clock.now().getTime();
  const upcoming = matches
    .filter((match) => rounds.has(match.roundId) && UPCOMING.includes(match.status))
    .filter((match) => (matchEnd(match, session.venue.settings) ?? Infinity) > now)
    .sort(
      (a, b) =>
        (rounds.get(a.roundId)?.number ?? 0) - (rounds.get(b.roundId)?.number ?? 0) ||
        (a.slot ? matchStart(a.slot).getTime() : 0) - (b.slot ? matchStart(b.slot).getTime() : 0),
    );
  const next = upcoming[0];
  return {
    team: session.team,
    league: session.league,
    venue: session.venue,
    next: next ? toView(deps, session, next, rounds.get(next.roundId)!, names) : null,
  };
}

async function loadCaptainMatch(deps: Deps, token: string, matchId: string) {
  const session = await resolveCaptain(deps, token);
  const match = requireFound(
    await deps.repos.matches.get(session.venue.id, matchId),
    "Meč nije pronađen.",
  );
  const side = sideOf(match, session.team.id);
  const round = requireFound(
    await deps.repos.rounds.get(session.venue.id, match.roundId),
    "Kolo nije pronađeno.",
  );
  if (round.status !== "sent") throw new AppError("Kolo još nije objavljeno.");
  return { session, match, side, round };
}

async function apply(
  deps: Deps,
  session: CaptainSession,
  match: MatchRecord,
  side: Side,
  change: MatchChange,
) {
  const saved = await deps.repos.matches.save({ ...match, ...change.match });
  await deps.repos.events.append(
    session.venue.id,
    change.events.map((event) => ({ matchId: match.id, actor: side, event, channel: "link" })),
  );
  return saved;
}

export async function confirmMatch(deps: Deps, token: string, matchId: string) {
  const { session, match, side } = await loadCaptainMatch(deps, token, matchId);
  return apply(deps, session, match, side, acceptByCaptain(match, side));
}

async function slotOptions(deps: Deps, session: CaptainSession, match: MatchRecord, round: Round) {
  const opponent = requireFound(
    await deps.repos.teams.get(session.venue.id, opponentId(match, session.team.id)),
    "Protivnik nije pronađen.",
  );
  const week = await deps.repos.matches.list(session.venue.id, {
    from: round.weekStart,
    to: addDays(round.weekStart, 6),
  });
  const occupied = week
    .filter((other) => other.id !== match.id)
    .filter((other) =>
      ["draft", "pending", "confirmed", "reschedule_proposed", "needs_decision"].includes(
        other.status,
      ),
    )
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
  const names = await teamNames(deps, session);
  const slots = await slotOptions(deps, session, match, round);
  return {
    match: toView(deps, session, match, round, names),
    policy: cancellationPolicy(
      match,
      deps.clock.now(),
      session.venue.settings.freeCancellationHours,
    ),
    freeHours: session.venue.settings.freeCancellationHours,
    slots: slots.map((slot) => ({ ...slot, courtName: courtName(session.courts, slot) ?? "" })),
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
  return apply(deps, session, match, side, change);
}

export async function noneFits(deps: Deps, token: string, matchId: string) {
  const { session, match, side } = await loadCaptainMatch(deps, token, matchId);
  return apply(deps, session, match, side, escalateToManager(match, side));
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
  return apply(deps, session, match, side, change);
}

export async function availabilityFor(deps: Deps, token: string) {
  const session = await resolveCaptain(deps, token);
  return {
    team: session.team,
    grid: availabilityGrid(session.venue.settings),
    selected: session.team.availability,
    lock: { weekday: session.venue.settings.lockWeekday, time: session.venue.settings.lockTime },
  };
}

export async function saveAvailability(deps: Deps, token: string, keys: readonly string[]) {
  const session = await resolveCaptain(deps, token);
  const allowed = new Set(
    availabilityGrid(session.venue.settings).flatMap(({ weekday, times }) =>
      times.map((time) => availabilityKey(weekday, time)),
    ),
  );
  const unique = [...new Set(keys)];
  if (unique.some((key) => !allowed.has(key)))
    throw new AppError("Termin nije u rasporedu balona.");
  const order = [...allowed];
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
  if (!match.slot) throw new AppError("Meč još nema termin.");
  const slot = match.slot;
  const [players, ratings, names] = await Promise.all([
    deps.repos.players.list(session.venue.id),
    deps.repos.ratings.list(session.venue.id),
    teamNames(deps, session),
  ]);
  const view = toView(deps, session, match, round, names);
  const allTeams = await deps.repos.teams.list(session.venue.id);
  const teamName = new Map(allTeams.map((team) => [team.id, team.name]));
  const court = courtName(session.courts, slot) ?? "";
  return {
    match: view,
    players: playersForMatch(players, slot.date, position)
      .map((player) => {
        const summary = ratingSummary(
          ratings
            .filter((rating) => rating.playerId === player.id)
            .map((rating) => ({ ...rating, teamName: teamName.get(rating.teamId) ?? "" })),
        );
        const message = playerRequestMessage({
          recipient: { name: player.name, phone: player.phone },
          teamName: session.team.name,
          opponentName: view.opponentName,
          slot: { date: slot.date, time: slot.time, courtName: court },
          position,
        });
        return {
          id: player.id,
          name: player.name,
          position: player.position,
          average: summary.average,
          count: summary.count,
          lastComment: summary.visibleComments[0] ?? null,
          delivery: deps.channel.prepare(message) satisfies PreparedDelivery,
        };
      })
      .sort((a, b) => (b.average ?? 0) - (a.average ?? 0) || b.count - a.count),
  };
}

export async function markPlayerFound(
  deps: Deps,
  token: string,
  matchId: string,
  playerId: string,
) {
  const { session, match, side } = await loadCaptainMatch(deps, token, matchId);
  requireFound(await deps.repos.players.get(session.venue.id, playerId), "Igrač nije pronađen.");
  const patch = side === "home" ? { homePlayerId: playerId } : { awayPlayerId: playerId };
  return deps.repos.matches.save({ ...match, ...patch });
}

function playerOf(match: MatchRecord, side: Side) {
  return side === "home" ? match.homePlayerId : match.awayPlayerId;
}

export async function ratePlayer(
  deps: Deps,
  token: string,
  matchId: string,
  score: number,
  comment: string,
) {
  const { session, match, side } = await loadCaptainMatch(deps, token, matchId);
  const playerId = playerOf(match, side);
  if (!playerId) throw new AppError("Za ovaj meč nije zabeležen slobodan igrač.");
  const end = matchEnd(match, session.venue.settings);
  if (end === null || end > deps.clock.now().getTime()) {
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
  const playerId = playerOf(match, side);
  if (!playerId) throw new AppError("Za ovaj meč nije zabeležen slobodan igrač.");
  const player = requireFound(
    await deps.repos.players.get(session.venue.id, playerId),
    "Igrač nije pronađen.",
  );
  const names = await teamNames(deps, session);
  return { match: toView(deps, session, match, round, names), player };
}

const PLAYED: readonly MatchRecord["status"][] = ["pending", "confirmed"];

export type ScheduleEntry = {
  match: CaptainMatchView;
  toRate: { playerId: string; name: string; position: string } | null;
};

export async function teamSchedule(deps: Deps, token: string) {
  const session = await resolveCaptain(deps, token);
  const [rounds, names, matches, ratings, players] = await Promise.all([
    sentRounds(deps, session),
    teamNames(deps, session),
    deps.repos.matches.list(session.venue.id, { teamId: session.team.id }),
    deps.repos.ratings.list(session.venue.id, { teamId: session.team.id }),
    deps.repos.players.list(session.venue.id),
  ]);
  const now = deps.clock.now().getTime();
  const visible = matches
    .filter((match) => rounds.has(match.roundId) && match.status !== "postponed")
    .map((match) => ({ match, round: rounds.get(match.roundId)! }))
    .sort((a, b) => a.round.number - b.round.number);

  const upcoming: ScheduleEntry[] = [];
  const played: ScheduleEntry[] = [];
  for (const { match, round } of visible) {
    const end = matchEnd(match, session.venue.settings);
    const view = toView(deps, session, match, round, names);
    if (end !== null && end <= now && PLAYED.includes(match.status)) {
      const playerId = playerOf(match, view.side);
      const player = playerId ? players.find((candidate) => candidate.id === playerId) : undefined;
      const rated = ratings.some((rating) => rating.matchId === match.id);
      played.unshift({
        match: view,
        toRate:
          player && !rated
            ? { playerId: player.id, name: player.name, position: player.position }
            : null,
      });
    } else if (end === null || end > now) {
      upcoming.push({ match: view, toRate: null });
    }
  }

  const allRounds = await deps.repos.rounds.list(session.venue.id, { leagueId: session.league.id });
  const lastSent = Math.max(0, ...[...rounds.values()].map((round) => round.number));
  const nextNumber = lastSent + 1;
  const nextWeek: IsoDate = addDays(session.league.startDate, 7 * (nextNumber - 1));
  const nextPublished = allRounds.some(
    (round) => round.number === nextNumber && round.status === "sent",
  );
  const lockDate = roundDeadlines(nextWeek, session.venue.settings).lockAt;

  return {
    team: session.team,
    league: session.league,
    upcoming,
    played,
    nextRound: nextPublished ? null : { number: nextNumber, publishedBy: lockDate.toISOString() },
  };
}
