import { pairKey, roundRobin, type Pair } from "./round-robin";
import { assignSlots, commonSlots, type TeamSchedulingProfile } from "./slot-assignment";
import type { SlotRef } from "./slots";

export type PairsForRoundInput = {
  /** Ekipe lige u stabilnom redosledu (npr. po datumu unosa). */
  teamIds: readonly string[];
  roundNumber: number;
  legs: 1 | 2;
  /** Parovi koji su već odigrani ili zakazani u ovom krugu. */
  played: readonly string[];
};

/**
 * The round robin pairing for the round, minus pairs that were already played because of an
 * earlier opponent swap; teams left without an opponent are re-paired among unplayed pairs.
 */
export function pairsForRound(input: PairsForRoundInput): Pair[] {
  const rounds = roundRobin(input.teamIds, { legs: input.legs });
  const scheduled = rounds[input.roundNumber - 1];
  if (!scheduled) return [];
  const legSize = rounds.length / input.legs;
  const leg = Math.floor((input.roundNumber - 1) / legSize);
  const played = new Set(input.played);

  const pairs = scheduled.filter((pair) => !played.has(pairKey(pair.home, pair.away)));
  const paired = new Set(pairs.flatMap((pair) => [pair.home, pair.away]));
  const unpaired = scheduled
    .flatMap((pair) => [pair.home, pair.away])
    .filter((teamId) => !paired.has(teamId));

  while (unpaired.length > 1) {
    const home = unpaired.shift()!;
    const index = unpaired.findIndex((away) => !played.has(pairKey(home, away)));
    if (index === -1) continue;
    const [away] = unpaired.splice(index, 1);
    pairs.push(leg === 0 ? { home, away: away! } : { home: away!, away: home });
  }
  return pairs;
}

export type PlannedMatch = Pair & { slot: SlotRef | null };

export type RoundDecision = {
  pair: Pair;
  /** Zamene protivnika: oba nova para još nisu igrala i imaju zajednički termin. */
  swaps: [Pair, Pair][];
};

export type PlanRoundInput = {
  pairs: readonly Pair[];
  teams: readonly TeamSchedulingProfile[];
  slots: readonly SlotRef[];
  played: readonly string[];
};

export type RoundPlan = {
  matches: PlannedMatch[];
  decisions: RoundDecision[];
};

export type SwapSuggestion<P extends Pair = Pair> = { other: P; pairs: [Pair, Pair] };

/** Re-pairings of `pair` with one other pair where both new pairs are allowed by `canPair`. */
export function suggestSwaps<P extends Pair>(
  pair: Pair,
  others: readonly P[],
  canPair: (home: string, away: string) => boolean,
): SwapSuggestion<P>[] {
  const swaps: SwapSuggestion<P>[] = [];
  for (const other of others) {
    if (other === pair || (other.home === pair.home && other.away === pair.away)) continue;
    const options: [Pair, Pair][] = [
      [
        { home: pair.home, away: other.home },
        { home: pair.away, away: other.away },
      ],
      [
        { home: pair.home, away: other.away },
        { home: pair.away, away: other.home },
      ],
    ];
    for (const option of options) {
      if (option.every((candidate) => canPair(candidate.home, candidate.away))) {
        swaps.push({ other, pairs: option });
      }
    }
  }
  return swaps;
}

export function planRound(input: PlanRoundInput): RoundPlan {
  const teams = new Map(input.teams.map((team) => [team.id, team]));
  const matches = input.pairs.map((pair, index) => ({ ...pair, id: String(index) }));
  const result = assignSlots({
    matches: matches.map(({ id, home, away }) => ({ id, homeTeamId: home, awayTeamId: away })),
    slots: input.slots,
    teams: input.teams,
  });

  const played = new Set(input.played);
  const canPair = (home: string, away: string) =>
    !played.has(pairKey(home, away)) &&
    commonSlots(teams.get(home), teams.get(away), input.slots).length > 0;

  const decisions: RoundDecision[] = result.unscheduled.map((id) => {
    const pair = input.pairs[Number(id)]!;
    const swaps = suggestSwaps(pair, input.pairs, canPair).map((swap) => swap.pairs);
    return { pair, swaps };
  });

  return {
    matches: matches.map(({ id, home, away }) => ({
      home,
      away,
      slot: result.assignments.get(id) ?? null,
    })),
    decisions,
  };
}
