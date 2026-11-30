import { addDays, mondayOf, type IsoDate } from "../time/calendar";

/** 1 = jedan krug, 2 = dva kruga (revanš sa zamenjenim domaćinom). */
export type Legs = 1 | 2;

const LEGS_LABEL: Record<Legs, string> = { 1: "Jedan krug", 2: "Dva kruga" };

export function legsLabel(legs: Legs): string {
  return LEGS_LABEL[legs];
}

export function totalRounds(teamCount: number, legs: Legs): number {
  if (teamCount < 2) return 0;
  return (teamCount % 2 === 0 ? teamCount - 1 : teamCount) * legs;
}

/** Leg of the round, from 0: in the second leg every pair meets again with sides swapped. */
export function legOf(roundNumber: number, teamCount: number, legs: Legs): number {
  const perLeg = totalRounds(teamCount, legs) / legs;
  return perLeg > 0 ? Math.floor((roundNumber - 1) / perLeg) : 0;
}

/** Monday of the round's week; round 1 is played in the week of `seasonStart`. */
export function roundWeekStart(seasonStart: IsoDate, roundNumber: number): IsoDate {
  return addDays(seasonStart, 7 * (roundNumber - 1));
}

/** Round number whose week contains `date`; 0 before the season starts. */
export function roundNumberAt(seasonStart: IsoDate, date: IsoDate): number {
  const weeks = Math.round(
    (Date.parse(mondayOf(date)) - Date.parse(seasonStart)) / (7 * 86_400_000),
  );
  return Math.max(0, weeks + 1);
}

/** The round the manager plans next: the first one from this week on that is not sent yet. */
export function roundToPlan(input: {
  seasonStart: IsoDate;
  totalRounds: number;
  sent: ReadonlySet<number>;
  today: IsoDate;
}): number {
  const current = Math.max(1, roundNumberAt(input.seasonStart, input.today));
  for (let number = current; number <= input.totalRounds; number += 1) {
    if (!input.sent.has(number)) return number;
  }
  return Math.max(1, Math.min(current, input.totalRounds));
}
