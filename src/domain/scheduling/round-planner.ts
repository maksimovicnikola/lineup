import { pairKey, roundRobin, type Pair } from "./round-robin";
import { legOf, type Legs } from "./season";
import { assignSlots, commonSlots, type TeamSchedulingProfile } from "./slot-assignment";
import type { SlotRef } from "./slots";

export type PairsForRoundInput = {
  /** Ekipe lige u stabilnom redosledu (npr. po datumu unosa). */
  teamIds: readonly string[];
  roundNumber: number;
  legs: Legs;
  /** Parovi koji su već odigrani ili zakazani u ovom krugu. */
  played: ReadonlySet<string>;
};

/**
 * The round robin pairing for the round, minus pairs that were already played because of an
 * earlier opponent swap; teams left without an opponent are re-paired among unplayed pairs.
 */
export function pairsForRound(input: PairsForRoundInput): Pair[] {
  const rounds = roundRobin(input.teamIds, { legs: input.legs });
  const scheduled = rounds[input.roundNumber - 1];
  if (!scheduled) return [];
  const leg = legOf(input.roundNumber, input.teamIds.length, input.legs);
  const { played } = input;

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

/** A slot for each pair, in the same order; null where no slot suits both teams. */
export function schedulePairs(
  pairs: readonly Pair[],
  slots: readonly SlotRef[],
  teams: readonly TeamSchedulingProfile[],
): PlannedMatch[] {
  const result = assignSlots({
    matches: pairs.map((pair, index) => ({
      id: String(index),
      homeTeamId: pair.home,
      awayTeamId: pair.away,
    })),
    slots,
    teams,
  });
  return pairs.map((pair, index) => ({
    home: pair.home,
    away: pair.away,
    slot: result.assignments.get(String(index)) ?? null,
  }));
}

export type SwapSuggestion<P extends Pair = Pair> = { other: P; pairs: [Pair, Pair] };

/** Re-pairings of `pair` with one other pair where both new pairs are allowed by `canPair`. */
function suggestSwaps<P extends Pair>(
  pair: Pair,
  others: readonly P[],
  canPair: (home: string, away: string) => boolean,
): SwapSuggestion<P>[] {
  const swaps: SwapSuggestion<P>[] = [];
  for (const other of others) {
    if (other.home === pair.home && other.away === pair.away) continue;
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

export type FeasibleSwapsInput<P extends PlannedMatch> = {
  /** The pair without a slot. */
  pair: Pair;
  /** The other pairs of the round, with the slot each one holds. */
  others: readonly P[];
  teams: readonly TeamSchedulingProfile[];
  /** Pair keys that already met in this leg. */
  played: ReadonlySet<string>;
  /** Every slot of the week, to check that a new pair shares an available slot at all. */
  weekSlots: readonly SlotRef[];
  /** Slots no match holds right now. */
  freeSlots: readonly SlotRef[];
};

/**
 * Opponent swaps that fix a pair without a slot: both new pairs have not met in this leg and both
 * fit into the free slots plus the slot the other pair gives up.
 */
export function feasibleSwaps<P extends PlannedMatch>(
  input: FeasibleSwapsInput<P>,
): SwapSuggestion<P>[] {
  const teams = new Map(input.teams.map((team) => [team.id, team]));
  const canPair = (home: string, away: string) =>
    !input.played.has(pairKey(home, away)) &&
    commonSlots(teams.get(home), teams.get(away), input.weekSlots).length > 0;
  return suggestSwaps(input.pair, input.others, canPair).filter((swap) => {
    const slots = swap.other.slot ? [...input.freeSlots, swap.other.slot] : input.freeSlots;
    return schedulePairs(swap.pairs, slots, input.teams).every((planned) => planned.slot);
  });
}
