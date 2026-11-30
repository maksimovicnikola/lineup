import { MatchRuleError, postpone, rescheduleByManager } from "@/domain/matches/match";
import { renderGroupMessage } from "@/domain/messaging/messages";
import { pairsForRound, planRound, suggestSwaps } from "@/domain/scheduling/round-planner";
import { pairKey, type Pair } from "@/domain/scheduling/round-robin";
import {
  assignSlots,
  commonSlots,
  type TeamSchedulingProfile,
} from "@/domain/scheduling/slot-assignment";
import {
  sameSlot,
  slotAvailabilityKey,
  weekSlots,
  weeklyTimes,
  type SlotRef,
} from "@/domain/scheduling/slots";
import {
  addDays,
  formatDateLong,
  mondayOf,
  localDateOf,
  parseTime,
  zonedToInstant,
  type IsoDate,
} from "@/domain/time/calendar";
import { roundDeadlines } from "@/domain/venue/venue-settings";
import { AppError, requireFound } from "./errors";
import type {
  Court,
  Deps,
  League,
  MatchRecord,
  NewMatch,
  PreparedDelivery,
  Round,
  Team,
  Venue,
} from "./ports";

/** Statuses whose match holds its slot. */
const HOLDS_SLOT: readonly MatchRecord["status"][] = [
  "draft",
  "pending",
  "confirmed",
  "reschedule_proposed",
  "needs_decision",
];

/** Statuses that count as the pair having met (or forfeited) in this leg. */
const COUNTS_AS_PLAYED: readonly MatchRecord["status"][] = [...HOLDS_SLOT, "late_cancelled"];

export function totalRounds(teamCount: number, legs: 1 | 2): number {
  if (teamCount < 2) return 0;
  return (teamCount % 2 === 0 ? teamCount - 1 : teamCount) * legs;
}

export function roundWeekStart(league: League, number: number): IsoDate {
  return addDays(league.startDate, 7 * (number - 1));
}

/** Round number whose week contains `date`; 0 before the season starts. */
export function roundNumberAt(league: League, date: IsoDate): number {
  const weeks = Math.round(
    (Date.parse(mondayOf(date)) - Date.parse(league.startDate)) / (7 * 86_400_000),
  );
  return Math.max(0, weeks + 1);
}

export function today(deps: Deps): IsoDate {
  return localDateOf(deps.clock.now());
}

async function loadVenue(deps: Deps, venueId: string): Promise<Venue> {
  return requireFound(await deps.repos.venues.get(venueId), "Balon nije pronađen.");
}

async function loadLeague(deps: Deps, venueId: string, leagueId: string): Promise<League> {
  return requireFound(await deps.repos.leagues.get(venueId, leagueId), "Liga nije pronađena.");
}

/** The round the manager works on: the first round from this week on that is not sent yet. */
export async function roundToOpen(deps: Deps, venueId: string, leagueId: string): Promise<number> {
  const league = await loadLeague(deps, venueId, leagueId);
  const teams = await deps.repos.teams.list(venueId, { leagueId });
  const total = totalRounds(teams.length, league.legs);
  const rounds = await deps.repos.rounds.list(venueId, { leagueId });
  const current = Math.max(1, roundNumberAt(league, today(deps)));
  for (let number = current; number <= total; number += 1) {
    const round = rounds.find((candidate) => candidate.number === number);
    if (!round || round.status === "draft") return number;
  }
  return Math.max(1, Math.min(current, total));
}

function legOf(number: number, teamCount: number, legs: 1 | 2): number {
  const perLeg = totalRounds(teamCount, legs) / legs;
  return perLeg > 0 ? Math.floor((number - 1) / perLeg) : 0;
}

function orderedTeams(teams: readonly Team[]): Team[] {
  return [...teams].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );
}

function middleMinute(venue: Venue): number {
  const times = weeklyTimes(venue.settings).map(parseTime);
  return ((times[0] ?? 0) + (times[times.length - 1] ?? 0)) / 2;
}

function schedulingProfiles(
  venue: Venue,
  teams: readonly Team[],
  history: readonly MatchRecord[],
): TeamSchedulingProfile[] {
  const middle = middleMinute(venue);
  return teams.map((team) => {
    let earlyCount = 0;
    let lateCount = 0;
    for (const match of history) {
      if (!match.slot || !COUNTS_AS_PLAYED.includes(match.status)) continue;
      if (match.homeTeamId !== team.id && match.awayTeamId !== team.id) continue;
      const minute = parseTime(match.slot.time);
      if (minute < middle) earlyCount += 1;
      if (minute > middle) lateCount += 1;
    }
    return { id: team.id, availability: new Set(team.availability), earlyCount, lateCount };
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
  leagueMatches: MatchRecord[];
  leagues: League[];
  rounds: Round[];
};

async function loadRoundContext(deps: Deps, venueId: string, round: Round): Promise<RoundContext> {
  const [venue, league, teams, courts, leagueMatches, leagues, rounds] = await Promise.all([
    loadVenue(deps, venueId),
    loadLeague(deps, venueId, round.leagueId),
    deps.repos.teams.list(venueId, { leagueId: round.leagueId }),
    deps.repos.courts.list(venueId),
    deps.repos.matches.list(venueId, { leagueId: round.leagueId }),
    deps.repos.leagues.list(venueId),
    deps.repos.rounds.list(venueId, { leagueId: round.leagueId }),
  ]);
  const weekEnd = addDays(round.weekStart, 6);
  const week = await deps.repos.matches.list(venueId, { from: round.weekStart, to: weekEnd });
  return {
    venue,
    league,
    round,
    teams: orderedTeams(teams),
    courts,
    slots: weekSlots(
      round.weekStart,
      venue.settings,
      courts.map((court) => court.id),
    ),
    matches: leagueMatches.filter((match) => match.roundId === round.id),
    busy: week.filter((match) => match.roundId !== round.id && HOLDS_SLOT.includes(match.status)),
    leagueMatches,
    leagues,
    rounds,
  };
}

function playedKeys(ctx: RoundContext): string[] {
  const leg = legOf(ctx.round.number, ctx.teams.length, ctx.league.legs);
  const roundNumber = new Map(ctx.rounds.map((round) => [round.id, round.number]));
  return ctx.leagueMatches
    .filter((match) => {
      if (match.roundId === ctx.round.id || !COUNTS_AS_PLAYED.includes(match.status)) return false;
      const number = roundNumber.get(match.roundId) ?? 0;
      return legOf(number, ctx.teams.length, ctx.league.legs) === leg;
    })
    .map((match) => pairKey(match.homeTeamId, match.awayTeamId));
}

function carriedOver(ctx: RoundContext): Pair[] {
  const roundNumber = new Map(ctx.rounds.map((round) => [round.id, round.number]));
  const active = new Set(
    ctx.leagueMatches
      .filter((match) => match.roundId !== ctx.round.id && match.status !== "postponed")
      .filter((match) => match.status !== "cancelled")
      .map((match) => pairKey(match.homeTeamId, match.awayTeamId)),
  );
  return ctx.leagueMatches
    .filter(
      (match) =>
        match.status === "postponed" &&
        (roundNumber.get(match.roundId) ?? 0) < ctx.round.number &&
        !active.has(pairKey(match.homeTeamId, match.awayTeamId)),
    )
    .map((match) => ({ home: match.homeTeamId, away: match.awayTeamId }));
}

function freeSlots(ctx: RoundContext, now: Date, except: readonly MatchRecord[] = []): SlotRef[] {
  const taken = [...ctx.busy, ...ctx.matches.filter((match) => !except.includes(match))]
    .filter((match) => HOLDS_SLOT.includes(match.status))
    .flatMap((match) => (match.slot ? [match.slot] : []));
  return ctx.slots.filter(
    (slot) =>
      !taken.some((other) => sameSlot(other, slot)) &&
      zonedToInstant(slot.date, slot.time).getTime() > now.getTime(),
  );
}

async function planMatches(deps: Deps, ctx: RoundContext): Promise<NewMatch[]> {
  const played = playedKeys(ctx);
  const pairs = [
    ...pairsForRound({
      teamIds: ctx.teams.map((team) => team.id),
      roundNumber: ctx.round.number,
      legs: ctx.league.legs,
      played,
    }),
    ...carriedOver(ctx),
  ];
  const plan = planRound({
    pairs,
    teams: schedulingProfiles(ctx.venue, ctx.teams, ctx.leagueMatches),
    slots: freeSlots({ ...ctx, matches: [] }, deps.clock.now()),
    played,
  });
  return plan.matches.map((planned) => ({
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
  }));
}

async function ensureRound(deps: Deps, venueId: string, league: League, number: number) {
  const existing = await deps.repos.rounds.byNumber(venueId, league.id, number);
  if (existing) return existing;
  const round = await deps.repos.rounds.create(venueId, {
    leagueId: league.id,
    number,
    weekStart: roundWeekStart(league, number),
    status: "draft",
  });
  const ctx = await loadRoundContext(deps, venueId, round);
  await deps.repos.matches.replaceForRound(venueId, round.id, await planMatches(deps, ctx));
  return round;
}

export async function regenerateRound(deps: Deps, venueId: string, roundId: string) {
  const round = requireFound(await deps.repos.rounds.get(venueId, roundId), "Kolo nije pronađeno.");
  if (round.status !== "draft") throw new AppError("Poslato kolo se ne pravi ponovo.");
  const ctx = await loadRoundContext(deps, venueId, round);
  await deps.repos.matches.replaceForRound(venueId, round.id, await planMatches(deps, ctx));
}

export type BoardMatch = MatchRecord & { homeName: string; awayName: string };

export type BoardCell =
  | { kind: "match"; slot: SlotRef; match: BoardMatch }
  | { kind: "other_league"; slot: SlotRef; leagueName: string }
  | { kind: "free"; slot: SlotRef };

export type BoardSwap = { otherMatchId: string; pairs: [Pair, Pair]; label: string };

export type BoardDecision = {
  match: BoardMatch;
  homeName: string;
  awayName: string;
  swaps: BoardSwap[];
};

export type RoundBoard = {
  league: League;
  leagues: { id: string; name: string }[];
  round: Round;
  totalRounds: number;
  courts: Court[];
  days: { date: IsoDate; label: string; rows: { time: string; cells: BoardCell[] }[] }[];
  matches: BoardMatch[];
  decisions: BoardDecision[];
  stats: {
    scheduled: number;
    total: number;
    withoutCommonSlot: number;
    availabilityEntered: number;
    teamCount: number;
  };
};

export async function getRoundBoard(
  deps: Deps,
  venueId: string,
  input: { leagueId: string; number?: number },
): Promise<RoundBoard> {
  const league = await loadLeague(deps, venueId, input.leagueId);
  const number = input.number ?? (await roundToOpen(deps, venueId, league.id));
  const round = await ensureRound(deps, venueId, league, number);
  const ctx = await loadRoundContext(deps, venueId, round);
  const names = new Map(ctx.teams.map((team) => [team.id, team.name]));
  const leagueNames = new Map(ctx.leagues.map((l) => [l.id, l.name]));
  const toBoard = (match: MatchRecord): BoardMatch => ({
    ...match,
    homeName: names.get(match.homeTeamId) ?? "—",
    awayName: names.get(match.awayTeamId) ?? "—",
  });
  const matches = ctx.matches.filter((match) => match.status !== "postponed").map(toBoard);

  const cellFor = (slot: SlotRef): BoardCell => {
    const own = matches.find(
      (match) => match.slot && sameSlot(match.slot, slot) && HOLDS_SLOT.includes(match.status),
    );
    if (own) return { kind: "match", slot, match: own };
    const other = ctx.busy.find((match) => match.slot && sameSlot(match.slot, slot));
    if (other)
      return { kind: "other_league", slot, leagueName: leagueNames.get(other.leagueId) ?? "" };
    return { kind: "free", slot };
  };

  const dates = [...new Set(ctx.slots.map((slot) => slot.date))].sort();
  const times = weeklyTimes(ctx.venue.settings);
  const days = dates.map((date) => ({
    date,
    label: formatDateLong(date),
    rows: times.map((time) => ({
      time,
      cells: ctx.courts.map((court) => cellFor({ date, time, courtId: court.id })),
    })),
  }));

  const profiles = new Map(
    schedulingProfiles(ctx.venue, ctx.teams, []).map((profile) => [profile.id, profile]),
  );
  const played = new Set(playedKeys(ctx));
  const openSlots = freeSlots(ctx, deps.clock.now());
  const unscheduled = matches.filter((match) => !match.slot);
  const decisions = unscheduled.map((match) => {
    const others = matches.filter((other) => other.id !== match.id);
    const othersAsPairs = others.map((other) => ({
      home: other.homeTeamId,
      away: other.awayTeamId,
      id: other.id,
      slot: other.slot,
    }));
    const swaps = suggestSwaps(
      { home: match.homeTeamId, away: match.awayTeamId },
      othersAsPairs,
      (home, away) =>
        !played.has(pairKey(home, away)) &&
        commonSlots(profiles.get(home), profiles.get(away), ctx.slots).length > 0,
    )
      .filter((swap) => {
        const slots = [...openSlots, ...(swap.other.slot ? [swap.other.slot] : [])];
        const result = assignSlots({
          matches: swap.pairs.map((pair, index) => ({
            id: String(index),
            homeTeamId: pair.home,
            awayTeamId: pair.away,
          })),
          slots,
          teams: [...profiles.values()],
        });
        return result.unscheduled.length === 0;
      })
      .map((swap) => ({
        otherMatchId: swap.other.id,
        pairs: swap.pairs,
        label: swap.pairs
          .map((pair) => `${names.get(pair.home)} – ${names.get(pair.away)}`)
          .join(" i "),
      }));
    return { match, homeName: match.homeName, awayName: match.awayName, swaps };
  });

  return {
    league,
    leagues: ctx.leagues.map(({ id, name }) => ({ id, name })),
    round,
    totalRounds: totalRounds(ctx.teams.length, league.legs),
    courts: ctx.courts,
    days,
    matches,
    decisions,
    stats: {
      scheduled: matches.filter((match) => match.slot).length,
      total: matches.length,
      withoutCommonSlot: decisions.length,
      availabilityEntered: ctx.teams.filter((team) => team.availability.length > 0).length,
      teamCount: ctx.teams.length,
    },
  };
}

async function loadMatchInRound(deps: Deps, venueId: string, matchId: string) {
  const match = requireFound(await deps.repos.matches.get(venueId, matchId), "Meč nije pronađen.");
  const round = requireFound(
    await deps.repos.rounds.get(venueId, match.roundId),
    "Kolo nije pronađeno.",
  );
  return { match, round };
}

export async function moveMatch(
  deps: Deps,
  venueId: string,
  input: { matchId: string; slot: SlotRef },
): Promise<{ match: MatchRecord; warnings: string[] }> {
  const { match, round } = await loadMatchInRound(deps, venueId, input.matchId);
  const ctx = await loadRoundContext(deps, venueId, round);
  if (!ctx.slots.some((slot) => sameSlot(slot, input.slot))) {
    throw new AppError("Termin nije u nedelji ovog kola.");
  }
  const open = freeSlots(ctx, deps.clock.now(), [match]);
  if (!open.some((slot) => sameSlot(slot, input.slot))) throw new AppError("Termin je zauzet.");

  const key = slotAvailabilityKey(input.slot);
  const warnings = [match.homeTeamId, match.awayTeamId].flatMap((teamId) => {
    const team = ctx.teams.find((candidate) => candidate.id === teamId);
    return team && !team.availability.includes(key)
      ? [`${team.name} nije prijavila dostupnost za taj termin.`]
      : [];
  });

  if (round.status === "draft") {
    const saved = await deps.repos.matches.save({ ...match, slot: input.slot });
    return { match: saved, warnings };
  }
  const change = rescheduleByManager(match, input.slot);
  const saved = await deps.repos.matches.save({ ...match, ...change.match });
  await deps.repos.events.append(
    venueId,
    change.events.map((event) => ({ matchId: match.id, actor: "manager", event, channel: "app" })),
  );
  return { match: saved, warnings };
}

export async function swapOpponents(
  deps: Deps,
  venueId: string,
  input: { matchId: string; otherMatchId: string; pairs: [Pair, Pair] },
): Promise<void> {
  const { match, round } = await loadMatchInRound(deps, venueId, input.matchId);
  const other = requireFound(
    await deps.repos.matches.get(venueId, input.otherMatchId),
    "Meč nije pronađen.",
  );
  if (round.status !== "draft" || other.roundId !== round.id) {
    throw new AppError("Protivnici se menjaju samo u kolu koje još nije poslato.");
  }
  const before = [match.homeTeamId, match.awayTeamId, other.homeTeamId, other.awayTeamId].sort();
  const after = input.pairs.flatMap((pair) => [pair.home, pair.away]).sort();
  if (before.join() !== after.join()) throw new AppError("Zamena mora zadržati iste ekipe.");

  const ctx = await loadRoundContext(deps, venueId, round);
  const result = assignSlots({
    matches: input.pairs.map((pair, index) => ({
      id: String(index),
      homeTeamId: pair.home,
      awayTeamId: pair.away,
    })),
    slots: freeSlots(ctx, deps.clock.now(), [match, other]),
    teams: schedulingProfiles(ctx.venue, ctx.teams, ctx.leagueMatches),
  });
  const [first, second] = input.pairs;
  await deps.repos.matches.save({
    ...match,
    homeTeamId: first.home,
    awayTeamId: first.away,
    slot: result.assignments.get("0") ?? null,
  });
  await deps.repos.matches.save({
    ...other,
    homeTeamId: second.home,
    awayTeamId: second.away,
    slot: result.assignments.get("1") ?? null,
  });
}

export async function postponeMatch(deps: Deps, venueId: string, matchId: string) {
  const { match } = await loadMatchInRound(deps, venueId, matchId);
  if (match.status === "confirmed" || match.status === "late_cancelled") {
    throw new MatchRuleError("Potvrđen ili otkazan meč se ne prebacuje.");
  }
  const change = postpone(match);
  await deps.repos.matches.save({ ...match, ...change.match });
  await deps.repos.events.append(venueId, [
    { matchId, actor: "manager", event: { type: "match_postponed", matchId }, channel: "app" },
  ]);
}

export async function approveAndSend(
  deps: Deps,
  venueId: string,
  roundId: string,
): Promise<{ round: Round; delivery: PreparedDelivery }> {
  const round = requireFound(await deps.repos.rounds.get(venueId, roundId), "Kolo nije pronađeno.");
  if (round.status !== "draft") throw new AppError("Kolo je već poslato.");
  const ctx = await loadRoundContext(deps, venueId, round);
  const drafts = ctx.matches.filter((match) => match.status === "draft");
  if (drafts.some((match) => !match.slot)) throw new AppError("Prvo rešite mečeve bez termina.");

  for (const match of drafts) await deps.repos.matches.save({ ...match, status: "pending" });
  const sent = await deps.repos.rounds.update(venueId, round.id, {
    status: "sent",
    sentAt: deps.clock.now().toISOString(),
  });

  const deadlines = roundDeadlines(round.weekStart, ctx.venue.settings);
  const text = renderGroupMessage(ctx.venue.settings.groupMessageTemplate, {
    roundNumber: round.number,
    leagueName: ctx.league.name,
    deadline: { date: deadlines.confirmByDate, time: deadlines.confirmByTime },
    link: deps.baseUrl,
  });
  const delivery = deps.channel.prepareBroadcast(text);
  await deps.repos.messages.append(venueId, {
    kind: "group_announcement",
    channel: deps.channel.channel,
    recipientName: `Grupa ${ctx.league.name}`,
    recipientPhone: null,
    body: text,
    matchId: null,
  });
  return { round: sent, delivery };
}
