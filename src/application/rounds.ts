import {
  countsAsPlayed,
  holdsSlot,
  matchStart,
  postpone,
  rescheduleByManager,
} from "@/domain/matches/match";
import { renderGroupMessage } from "@/domain/messaging/messages";
import {
  feasibleSwaps,
  pairsForRound,
  schedulePairs,
  type PlannedMatch,
} from "@/domain/scheduling/round-planner";
import { pairKey, type Pair } from "@/domain/scheduling/round-robin";
import { legOf, roundToPlan, roundWeekStart, totalRounds } from "@/domain/scheduling/season";
import { eveningHalf, type TeamSchedulingProfile } from "@/domain/scheduling/slot-assignment";
import {
  sameSlot,
  slotAvailabilityKey,
  weekSlots,
  weeklyTimes,
  type SlotRef,
} from "@/domain/scheduling/slots";
import { addDays, formatDateLong, type IsoDate } from "@/domain/time/calendar";
import { roundDeadlines } from "@/domain/venue/venue-settings";
import { availabilityLock, lacksAvailability, type AvailabilityLock } from "./availability";
import { AppError, requireFound } from "./errors";
import { roundHistory, type HistoryEntry } from "./history";
import { loadMatch, loadRound, loadVenue, nameMap, today } from "./lookups";
import { BY_MANAGER, saveChange } from "./match-changes";
import { prepareGroupMessage } from "./messaging";
import type {
  Court,
  Deps,
  League,
  MatchRecord,
  NewMatch,
  PreparedDelivery,
  Round,
  SlotRental,
  Team,
  Venue,
} from "./ports";

/** The round the manager works on in a league: the first one from this week on not sent yet. */
export function roundToOpen(
  league: League,
  teamCount: number,
  leagueRounds: readonly Round[],
  date: IsoDate,
): number {
  return roundToPlan({
    seasonStart: league.startDate,
    totalRounds: totalRounds(teamCount, league.legs),
    sent: new Set(
      leagueRounds.filter((round) => round.status === "sent").map((round) => round.number),
    ),
    today: date,
  });
}

function schedulingProfiles(
  venue: Venue,
  teams: readonly Team[],
  history: readonly MatchRecord[],
): TeamSchedulingProfile[] {
  const half = eveningHalf(weeklyTimes(venue.settings));
  return teams.map((team) => {
    const halves = history.flatMap((match) =>
      match.slot &&
      countsAsPlayed(match.status) &&
      (match.homeTeamId === team.id || match.awayTeamId === team.id)
        ? [half(match.slot.time)]
        : [],
    );
    return {
      id: team.id,
      availability: new Set(team.availability),
      earlyCount: halves.filter((side) => side === -1).length,
      lateCount: halves.filter((side) => side === 1).length,
    };
  });
}

type RoundContext = {
  venue: Venue;
  league: League;
  round: Round;
  teams: Team[];
  courts: Court[];
  /** All slots of the round week. */
  slots: SlotRef[];
  /** Matches of this round. */
  matches: MatchRecord[];
  /** Matches of other rounds and leagues that hold a slot in this week. */
  busy: MatchRecord[];
  /** Slots of this week the manager rented out. */
  rentals: SlotRental[];
  leagueMatches: MatchRecord[];
  leagues: League[];
  /** Number of every round of the league, by round id. */
  roundNumbers: Map<string, number>;
};

async function loadRoundContext(deps: Deps, venueId: string, round: Round): Promise<RoundContext> {
  const weekRange = { from: round.weekStart, to: addDays(round.weekStart, 6) };
  const [venue, leagues, teams, courts, leagueMatches, rounds, week, rentals] = await Promise.all([
    loadVenue(deps, venueId),
    deps.repos.leagues.list(venueId),
    deps.repos.teams.list(venueId, { leagueId: round.leagueId }),
    deps.repos.courts.list(venueId),
    deps.repos.matches.list(venueId, { leagueId: round.leagueId }),
    deps.repos.rounds.list(venueId, { leagueId: round.leagueId }),
    deps.repos.matches.list(venueId, weekRange),
    deps.repos.rentals.list(venueId, weekRange),
  ]);
  return {
    venue,
    league: requireFound(
      leagues.find((league) => league.id === round.leagueId),
      "Liga nije pronađena.",
    ),
    round,
    teams,
    courts,
    slots: weekSlots(
      round.weekStart,
      venue.settings,
      courts.map((court) => court.id),
    ),
    matches: leagueMatches.filter((match) => match.roundId === round.id),
    busy: week.filter((match) => match.roundId !== round.id && holdsSlot(match.status)),
    rentals,
    leagueMatches,
    leagues,
    roundNumbers: new Map(rounds.map((other) => [other.id, other.number])),
  };
}

/** Pairs that already met in this leg, in other rounds of the league. */
function playedPairs(ctx: RoundContext): Set<string> {
  const { teams, league, round } = ctx;
  const leg = legOf(round.number, teams.length, league.legs);
  return new Set(
    ctx.leagueMatches
      .filter(
        (match) =>
          match.roundId !== round.id &&
          countsAsPlayed(match.status) &&
          legOf(ctx.roundNumbers.get(match.roundId) ?? 0, teams.length, league.legs) === leg,
      )
      .map((match) => pairKey(match.homeTeamId, match.awayTeamId)),
  );
}

/**
 * Pairs postponed in earlier rounds that no other round has picked up yet. A pair postponed
 * again in a later round has a postponed match in each of those rounds, but it is carried once.
 */
function carriedOver(ctx: RoundContext): Pair[] {
  const pickedUp = new Set(
    ctx.leagueMatches
      .filter(
        (match) =>
          match.roundId !== ctx.round.id &&
          match.status !== "postponed" &&
          match.status !== "cancelled",
      )
      .map((match) => pairKey(match.homeTeamId, match.awayTeamId)),
  );
  const carried = new Map<string, Pair>();
  for (const match of ctx.leagueMatches) {
    const key = pairKey(match.homeTeamId, match.awayTeamId);
    if (
      match.status === "postponed" &&
      (ctx.roundNumbers.get(match.roundId) ?? 0) < ctx.round.number &&
      !pickedUp.has(key) &&
      !carried.has(key)
    ) {
      carried.set(key, { home: match.homeTeamId, away: match.awayTeamId });
    }
  }
  return [...carried.values()];
}

/** Future slots of the week that no match holds and nobody rented, not counting `except`. */
function freeSlots(ctx: RoundContext, now: Date, except: readonly string[] = []): SlotRef[] {
  const taken = [
    ...[...ctx.busy, ...ctx.matches.filter((match) => !except.includes(match.id))]
      .filter((match) => holdsSlot(match.status))
      .flatMap((match) => (match.slot ? [match.slot] : [])),
    ...ctx.rentals,
  ];
  return ctx.slots.filter(
    (slot) =>
      !taken.some((other) => sameSlot(other, slot)) && matchStart(slot).getTime() > now.getTime(),
  );
}

function draftMatch(ctx: RoundContext, planned: PlannedMatch): NewMatch {
  return {
    venueId: ctx.venue.id,
    leagueId: ctx.league.id,
    roundId: ctx.round.id,
    homeTeamId: planned.home,
    awayTeamId: planned.away,
    slot: planned.slot,
    status: "draft",
    confirmedHome: false,
    confirmedAway: false,
    proposedSlot: null,
    proposedBy: null,
    cancelledBy: null,
    depositUsed: false,
    homePlayerId: null,
    awayPlayerId: null,
    result: null,
  };
}

/** Replaces the round's matches with a fresh proposal from current availability. */
async function replan(deps: Deps, ctx: RoundContext): Promise<void> {
  const pairs = [
    ...pairsForRound({
      teamIds: ctx.teams.map((team) => team.id),
      roundNumber: ctx.round.number,
      legs: ctx.league.legs,
      played: playedPairs(ctx),
    }),
    ...carriedOver(ctx),
  ];
  const planned = schedulePairs(
    pairs,
    freeSlots(
      ctx,
      deps.clock.now(),
      ctx.matches.map((match) => match.id),
    ),
    schedulingProfiles(ctx.venue, ctx.teams, ctx.leagueMatches),
  );
  await deps.repos.matches.replaceForRound(
    ctx.venue.id,
    ctx.round.id,
    planned.map((match) => draftMatch(ctx, match)),
  );
}

/** The round with this number; the first time, its draft is created from the algorithm. */
export async function ensureRound(deps: Deps, venueId: string, league: League, number: number) {
  const existing = await deps.repos.rounds.byNumber(venueId, league.id, number);
  if (existing) return existing;
  const round = await deps.repos.rounds.create(venueId, {
    leagueId: league.id,
    number,
    weekStart: roundWeekStart(league.startDate, number),
    status: "draft",
  });
  try {
    await replan(deps, await loadRoundContext(deps, venueId, round));
  } catch (error) {
    // A draft without matches would stay empty, so the next visit plans the round again.
    await deps.repos.rounds.delete(venueId, round.id);
    throw error;
  }
  return round;
}

export async function regenerateRound(deps: Deps, venueId: string, roundId: string) {
  const round = await loadRound(deps, venueId, roundId);
  if (round.status !== "draft") throw new AppError("Poslato kolo se ne pravi ponovo.");
  await replan(deps, await loadRoundContext(deps, venueId, round));
}

export type BoardMatch = MatchRecord & { homeName: string; awayName: string };

export type BoardCell =
  | { kind: "match"; slot: SlotRef; match: BoardMatch }
  | { kind: "other_league"; slot: SlotRef; leagueName: string }
  | { kind: "rented"; slot: SlotRef; note: string }
  | { kind: "free"; slot: SlotRef };

export type BoardDay = {
  date: IsoDate;
  label: string;
  rows: { time: string; cells: BoardCell[] }[];
};

export type BoardSwap = { otherMatchId: string; pairs: [Pair, Pair]; label: string };

export type BoardDecision = { match: BoardMatch; swaps: BoardSwap[] };

export type LeagueOption = { id: string; name: string };

export type RoundBoard = {
  league: League;
  leagues: LeagueOption[];
  round: Round;
  totalRounds: number;
  courts: Court[];
  days: BoardDay[];
  matches: BoardMatch[];
  decisions: BoardDecision[];
  missingAvailability: Pick<Team, "id" | "name" | "captainName">[];
  availabilityLock: AvailabilityLock;
  /** History of each match, by match id; empty until the round is sent. */
  history: Record<string, HistoryEntry[]>;
  stats: {
    scheduled: number;
    total: number;
    withoutCommonSlot: number;
    availabilityEntered: number;
    teamCount: number;
  };
};

function boardDays(ctx: RoundContext, matches: readonly BoardMatch[]): BoardDay[] {
  const leagueNames = nameMap(ctx.leagues);
  const cellFor = (slot: SlotRef): BoardCell => {
    const own = matches.find(
      (match) => match.slot && sameSlot(match.slot, slot) && holdsSlot(match.status),
    );
    if (own) return { kind: "match", slot, match: own };
    const other = ctx.busy.find((match) => match.slot && sameSlot(match.slot, slot));
    if (other) {
      return { kind: "other_league", slot, leagueName: leagueNames.get(other.leagueId) ?? "" };
    }
    const rental = ctx.rentals.find((candidate) => sameSlot(candidate, slot));
    if (rental) return { kind: "rented", slot, note: rental.note };
    return { kind: "free", slot };
  };
  const dates = [...new Set(ctx.slots.map((slot) => slot.date))].sort();
  const times = weeklyTimes(ctx.venue.settings);
  return dates.map((date) => ({
    date,
    label: formatDateLong(date),
    rows: times.map((time) => ({
      time,
      cells: ctx.courts.map((court) => cellFor({ date, time, courtId: court.id })),
    })),
  }));
}

/** Matches without a slot, each with the opponent swaps that would give both pairs a slot. */
function boardDecisions(
  ctx: RoundContext,
  matches: readonly BoardMatch[],
  names: ReadonlyMap<string, string>,
  now: Date,
): BoardDecision[] {
  const teams = schedulingProfiles(ctx.venue, ctx.teams, []);
  const played = playedPairs(ctx);
  const open = freeSlots(ctx, now);
  const label = (pair: Pair) => `${names.get(pair.home)} – ${names.get(pair.away)}`;
  return matches
    .filter((match) => !match.slot)
    .map((match) => ({
      match,
      swaps: feasibleSwaps({
        pair: { home: match.homeTeamId, away: match.awayTeamId },
        others: matches
          .filter((other) => other.id !== match.id)
          .map((other) => ({
            id: other.id,
            home: other.homeTeamId,
            away: other.awayTeamId,
            slot: other.slot,
          })),
        teams,
        played,
        weekSlots: ctx.slots,
        freeSlots: open,
      }).map((swap) => ({
        otherMatchId: swap.other.id,
        pairs: swap.pairs,
        label: swap.pairs.map(label).join(" i "),
      })),
    }));
}

function roundBoard(
  ctx: RoundContext,
  now: Date,
  history: Record<string, HistoryEntry[]>,
): RoundBoard {
  const names = nameMap(ctx.teams);
  const matches = ctx.matches
    .filter((match) => match.status !== "postponed")
    .map((match) => ({
      ...match,
      homeName: names.get(match.homeTeamId) ?? "—",
      awayName: names.get(match.awayTeamId) ?? "—",
    }));
  const decisions = boardDecisions(ctx, matches, names, now);
  return {
    league: ctx.league,
    leagues: ctx.leagues.map(({ id, name }) => ({ id, name })),
    round: ctx.round,
    totalRounds: totalRounds(ctx.teams.length, ctx.league.legs),
    courts: ctx.courts,
    days: boardDays(ctx, matches),
    matches,
    decisions,
    missingAvailability: ctx.teams
      .filter(lacksAvailability)
      .map(({ id, name, captainName }) => ({ id, name, captainName })),
    availabilityLock: availabilityLock(ctx.round.weekStart, ctx.venue.settings, now),
    history,
    stats: {
      scheduled: matches.filter((match) => match.slot).length,
      total: matches.length,
      withoutCommonSlot: decisions.length,
      availabilityEntered: ctx.teams.filter((team) => !lacksAvailability(team)).length,
      teamCount: ctx.teams.length,
    },
  };
}

export type RoundBoardPage =
  | { kind: "no_leagues" }
  | { kind: "no_teams"; league: League; leagues: LeagueOption[] }
  | { kind: "board"; board: RoundBoard };

/**
 * The scheduling board of a league's round; by default the first league and the round to work
 * on. The first time a round is opened, its draft is created from the algorithm's proposal.
 */
export async function openRoundBoard(
  deps: Deps,
  venueId: string,
  input: { leagueId?: string; number?: number },
): Promise<RoundBoardPage> {
  const leagues = await deps.repos.leagues.list(venueId);
  const league = leagues.find((candidate) => candidate.id === input.leagueId) ?? leagues[0];
  if (!league) return { kind: "no_leagues" };
  const [teams, rounds] = await Promise.all([
    deps.repos.teams.list(venueId, { leagueId: league.id }),
    deps.repos.rounds.list(venueId, { leagueId: league.id }),
  ]);
  const total = totalRounds(teams.length, league.legs);
  if (total === 0) {
    return { kind: "no_teams", league, leagues: leagues.map(({ id, name }) => ({ id, name })) };
  }
  const number = input.number
    ? Math.min(Math.max(1, Math.trunc(input.number)), total)
    : roundToOpen(league, teams.length, rounds, today(deps));
  const round = await ensureRound(deps, venueId, league, number);
  const ctx = await loadRoundContext(deps, venueId, round);
  const history = await roundHistory(deps, venueId, {
    round,
    matches: ctx.matches,
    teamNames: nameMap(ctx.teams),
    courts: ctx.courts,
  });
  return { kind: "board", board: roundBoard(ctx, deps.clock.now(), history) };
}

async function contextOf(deps: Deps, venueId: string, match: MatchRecord) {
  return loadRoundContext(deps, venueId, await loadRound(deps, venueId, match.roundId));
}

export async function moveMatch(
  deps: Deps,
  venueId: string,
  input: { matchId: string; slot: SlotRef },
): Promise<{ match: MatchRecord; warnings: string[] }> {
  const match = await loadMatch(deps, venueId, input.matchId);
  const ctx = await contextOf(deps, venueId, match);
  if (!ctx.slots.some((slot) => sameSlot(slot, input.slot))) {
    throw new AppError("Termin nije u nedelji ovog kola.");
  }
  if (ctx.rentals.some((rental) => sameSlot(rental, input.slot))) {
    throw new AppError("Termin je iznajmljen. Oslobodite ga na strani Slobodni termini.");
  }
  const open = freeSlots(ctx, deps.clock.now(), [match.id]);
  if (!open.some((slot) => sameSlot(slot, input.slot))) throw new AppError("Termin je zauzet.");

  const key = slotAvailabilityKey(input.slot);
  const warnings = [match.homeTeamId, match.awayTeamId].flatMap((teamId) => {
    const team = ctx.teams.find((candidate) => candidate.id === teamId);
    return team && !team.availability.includes(key)
      ? [`${team.name} nije prijavila dostupnost za taj termin.`]
      : [];
  });

  const saved =
    ctx.round.status === "draft"
      ? await deps.repos.matches.save({ ...match, slot: input.slot })
      : await saveChange(deps, match, rescheduleByManager(match, input.slot), BY_MANAGER);
  return { match: saved, warnings };
}

export async function swapOpponents(
  deps: Deps,
  venueId: string,
  input: { matchId: string; otherMatchId: string; pairs: [Pair, Pair] },
): Promise<void> {
  const [match, other] = await Promise.all([
    loadMatch(deps, venueId, input.matchId),
    loadMatch(deps, venueId, input.otherMatchId),
  ]);
  const ctx = await contextOf(deps, venueId, match);
  if (ctx.round.status !== "draft" || other.roundId !== ctx.round.id) {
    throw new AppError("Protivnici se menjaju samo u kolu koje još nije poslato.");
  }
  const before = [match.homeTeamId, match.awayTeamId, other.homeTeamId, other.awayTeamId].sort();
  const after = input.pairs.flatMap((pair) => [pair.home, pair.away]).sort();
  if (before.join() !== after.join()) throw new AppError("Zamena mora zadržati iste ekipe.");

  const planned = schedulePairs(
    input.pairs,
    freeSlots(ctx, deps.clock.now(), [match.id, other.id]),
    schedulingProfiles(ctx.venue, ctx.teams, ctx.leagueMatches),
  );
  await Promise.all(
    [match, other].map((record, index) => {
      const { home, away, slot } = planned[index]!;
      return deps.repos.matches.save({ ...record, homeTeamId: home, awayTeamId: away, slot });
    }),
  );
}

export async function postponeMatch(deps: Deps, venueId: string, matchId: string) {
  const match = await loadMatch(deps, venueId, matchId);
  await saveChange(deps, match, postpone(match), BY_MANAGER);
}

/** Every match of a draft round has a slot or was postponed. */
export function readyToSend(round: Round, matches: readonly MatchRecord[]): boolean {
  const drafts = matches.filter((match) => match.status === "draft");
  return round.status === "draft" && drafts.length > 0 && drafts.every((match) => match.slot);
}

/** Sends the round's matches to the captains; the group message is up to the caller. */
export async function publishRound(deps: Deps, venueId: string, round: Round): Promise<Round> {
  if (round.status !== "draft") throw new AppError("Kolo je već poslato.");
  const matches = await deps.repos.matches.list(venueId, { roundId: round.id });
  const drafts = matches.filter((match) => match.status === "draft");
  if (drafts.some((match) => !match.slot)) throw new AppError("Prvo rešite mečeve bez termina.");
  await Promise.all(
    drafts.map((match) => deps.repos.matches.save({ ...match, status: "pending" })),
  );
  return deps.repos.rounds.update(venueId, round.id, {
    status: "sent",
    sentAt: deps.clock.now().toISOString(),
  });
}

export async function approveAndSend(
  deps: Deps,
  venueId: string,
  roundId: string,
): Promise<{ round: Round; delivery: PreparedDelivery }> {
  const round = await loadRound(deps, venueId, roundId);
  const [venue, league] = await Promise.all([
    loadVenue(deps, venueId),
    deps.repos.leagues.get(venueId, round.leagueId),
  ]);
  const name = requireFound(league, "Liga nije pronađena.").name;
  const sent = await publishRound(deps, venueId, round);
  const text = renderGroupMessage(venue.settings.groupMessageTemplate, {
    roundNumber: round.number,
    leagueName: name,
    deadline: roundDeadlines(round.weekStart, venue.settings).confirmDeadline,
    link: deps.baseUrl,
  });
  const delivery = await prepareGroupMessage(deps, venueId, {
    kind: "group_announcement",
    groupName: `Grupa ${name}`,
    text,
  });
  return { round: sent, delivery };
}
