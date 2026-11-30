import { parseTime, type LocalTime } from "../time/calendar";
import { slotAvailabilityKey, slotId, type AvailabilityKey, type SlotRef } from "./slots";

export type MatchToSchedule = { id: string; homeTeamId: string; awayTeamId: string };

export type TeamSchedulingProfile = {
  id: string;
  availability: ReadonlySet<AvailabilityKey>;
  /** Broj ranih i kasnih termina koje je ekipa već igrala, za ravnomernu raspodelu. */
  earlyCount: number;
  lateCount: number;
};

export type AssignSlotsInput = {
  matches: readonly MatchToSchedule[];
  /** Slobodni termini kola; zauzete termine drugih liga pozivalac izbacuje unapred. */
  slots: readonly SlotRef[];
  teams: readonly TeamSchedulingProfile[];
  /** Gornja granica pretrage, da raspored uvek završi brzo. */
  maxSteps?: number;
};

export type AssignSlotsResult = {
  assignments: Map<string, SlotRef>;
  unscheduled: string[];
};

type Candidate = { slot: SlotRef; key: string; cost: number };

export function commonSlots(
  home: TeamSchedulingProfile | undefined,
  away: TeamSchedulingProfile | undefined,
  slots: readonly SlotRef[],
): SlotRef[] {
  if (!home || !away) return [];
  return slots.filter((slot) => {
    const key = slotAvailabilityKey(slot);
    return home.availability.has(key) && away.availability.has(key);
  });
}

export type EveningHalf = -1 | 0 | 1;

/** Early (-1) or late (1) relative to the middle of `times`; 0 in the middle. */
export function eveningHalf(times: readonly LocalTime[]): (time: LocalTime) => EveningHalf {
  const minutes = times.map(parseTime);
  if (new Set(minutes).size < 2) return () => 0;
  const middle = (Math.min(...minutes) + Math.max(...minutes)) / 2;
  return (time) => Math.sign(parseTime(time) - middle) as EveningHalf;
}

function balanceCost(team: TeamSchedulingProfile | undefined, side: EveningHalf): number {
  if (!team || side === 0) return 0;
  const surplus = side === -1 ? team.earlyCount - team.lateCount : team.lateCount - team.earlyCount;
  return Math.max(0, surplus + 1);
}

/**
 * Constraint search: every match needs a slot where both teams are available, and a slot holds
 * one match. Picks the most constrained match first (MRV), tries the cheapest slots first, and
 * keeps the solution with the most scheduled matches and the lowest early/late imbalance.
 */
export function assignSlots(input: AssignSlotsInput): AssignSlotsResult {
  const teams = new Map(input.teams.map((team) => [team.id, team]));
  const half = eveningHalf(input.slots.map((slot) => slot.time));
  const maxSteps = input.maxSteps ?? 50_000;

  const candidates = new Map<string, Candidate[]>();
  for (const match of input.matches) {
    const home = teams.get(match.homeTeamId);
    const away = teams.get(match.awayTeamId);
    const options = commonSlots(home, away, input.slots).map((slot) => {
      const side = half(slot.time);
      return { slot, key: slotId(slot), cost: balanceCost(home, side) + balanceCost(away, side) };
    });
    options.sort((a, b) => a.cost - b.cost || a.key.localeCompare(b.key));
    candidates.set(match.id, options);
  }

  const byId = new Map(input.matches.map((match) => [match.id, match]));
  const used = new Set<string>();
  const busy = new Set<string>();
  const busyKeys = (matchId: string, slot: SlotRef) => {
    const match = byId.get(matchId)!;
    const at = `${slot.date}T${slot.time}`;
    return [`${match.homeTeamId}@${at}`, `${match.awayTeamId}@${at}`];
  };
  const current = new Map<string, Candidate>();
  let best = { assigned: -1, cost: Number.POSITIVE_INFINITY, picks: new Map<string, Candidate>() };
  let steps = 0;

  const open = (remaining: readonly string[]) =>
    remaining
      .map((id) => ({
        id,
        options: (candidates.get(id) ?? []).filter(
          (option) =>
            !used.has(option.key) && !busyKeys(id, option.slot).some((key) => busy.has(key)),
        ),
      }))
      .sort((a, b) => a.options.length - b.options.length);

  const search = (remaining: string[], cost: number) => {
    steps += 1;
    if (steps > maxSteps) return;
    const assigned = current.size;
    if (assigned + remaining.length < best.assigned) return;
    if (assigned + remaining.length === best.assigned && cost >= best.cost) return;

    if (remaining.length === 0) {
      best = { assigned, cost, picks: new Map(current) };
      return;
    }

    const [next] = open(remaining);
    if (!next) return;
    const rest = remaining.filter((id) => id !== next.id);
    for (const option of next.options) {
      const teamKeys = busyKeys(next.id, option.slot);
      used.add(option.key);
      teamKeys.forEach((key) => busy.add(key));
      current.set(next.id, option);
      search(rest, cost + option.cost);
      current.delete(next.id);
      teamKeys.forEach((key) => busy.delete(key));
      used.delete(option.key);
      if (steps > maxSteps) return;
    }
    search(rest, cost);
  };

  search(
    input.matches.map((match) => match.id),
    0,
  );

  const assignments = new Map<string, SlotRef>();
  for (const [matchId, pick] of best.picks) assignments.set(matchId, pick.slot);
  const unscheduled = input.matches.map((match) => match.id).filter((id) => !assignments.has(id));
  return { assignments, unscheduled };
}
