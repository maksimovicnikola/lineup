export type Pair<TeamId extends string = string> = { home: TeamId; away: TeamId };

export type RoundRobinOptions = {
  /** 1 = jedan krug, 2 = dva kruga (revanš sa zamenjenim domaćinom). */
  legs?: 1 | 2;
};

const BYE = Symbol("bye");

export function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/**
 * Circle method: the first team stays fixed while the rest rotate, so every pair meets exactly once
 * per leg. With an odd number of teams one team rests each round.
 */
export function roundRobin<TeamId extends string>(
  teams: readonly TeamId[],
  options: RoundRobinOptions = {},
): Pair<TeamId>[][] {
  if (teams.length < 2) return [];
  const legs = options.legs ?? 1;
  const slots: (TeamId | typeof BYE)[] = [...teams];
  if (slots.length % 2 === 1) slots.push(BYE);

  const roundCount = slots.length - 1;
  const half = slots.length / 2;
  const firstLeg: Pair<TeamId>[][] = [];
  let rotation = [...slots];

  for (let round = 0; round < roundCount; round += 1) {
    const pairs: Pair<TeamId>[] = [];
    for (let index = 0; index < half; index += 1) {
      const a = rotation[index];
      const b = rotation[rotation.length - 1 - index];
      if (a === undefined || b === undefined || a === BYE || b === BYE) continue;
      const swap = index === 0 ? round % 2 === 1 : (round + index) % 2 === 1;
      pairs.push(swap ? { home: b, away: a } : { home: a, away: b });
    }
    firstLeg.push(pairs);
    const [fixed, ...rest] = rotation;
    const last = rest.pop();
    if (fixed === undefined || last === undefined) break;
    rotation = [fixed, last, ...rest];
  }

  if (legs === 1) return firstLeg;
  const secondLeg = firstLeg.map((pairs) =>
    pairs.map(({ home, away }) => ({ home: away, away: home })),
  );
  return [...firstLeg, ...secondLeg];
}
