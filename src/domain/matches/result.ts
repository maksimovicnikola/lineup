import { MatchRuleError, matchStart, type Match, type MatchStatus, type Side } from "./match";

export type Score = { home: number; away: number };

export type ResultStatus = "reported" | "confirmed" | "disputed";

export type MatchResult = Score & {
  status: ResultStatus;
  /** A captain's score waits for the other team; the manager's is final. */
  by: Side | "manager";
  at: string;
};

export type ResultEvent =
  | { type: "result_reported"; matchId: string; side: Side; home: number; away: number }
  | { type: "result_confirmed"; matchId: string; side: Side }
  | { type: "result_disputed"; matchId: string; side: Side }
  | { type: "result_set"; matchId: string; home: number; away: number };

export type ResultChange = { result: MatchResult; events: ResultEvent[] };

type Scored = Pick<Match, "id" | "status" | "slot" | "cancelledBy"> & {
  result: MatchResult | null;
};

/** A captain's score that the other team does not dispute within this time stands. */
export const RESULT_STANDS_AFTER_HOURS = 48;

/** The registered score of a match one team cancelled late, for the other team. */
const FORFEIT_GOALS = 3;

const MAX_GOALS = 99;

/** Matches that were played as scheduled; the others have no score from the captains. */
const PLAYED: readonly MatchStatus[] = ["pending", "confirmed"];

function validateScore(score: Score) {
  const valid = (goals: number) => Number.isInteger(goals) && goals >= 0 && goals <= MAX_GOALS;
  if (!valid(score.home) || !valid(score.away)) {
    throw new MatchRuleError(`Upišite broj golova od 0 do ${MAX_GOALS}.`);
  }
}

function assertStarted(match: Scored, now: Date) {
  if (!match.slot || matchStart(match.slot).getTime() > now.getTime()) {
    throw new MatchRuleError("Rezultat se upisuje posle početka meča.");
  }
}

/** The result as the league sees it now: an undisputed score stands after 48 hours. */
export function resultState(match: Scored, now: Date): ResultStatus | null {
  const { result } = match;
  if (!result) return null;
  const stands = Date.parse(result.at) + RESULT_STANDS_AFTER_HOURS * 3_600_000 <= now.getTime();
  return result.status === "reported" && stands ? "confirmed" : result.status;
}

export function reportResult(match: Scored, side: Side, score: Score, now: Date): ResultChange {
  if (!PLAYED.includes(match.status)) {
    throw new MatchRuleError("Za ovaj meč se ne upisuje rezultat.");
  }
  assertStarted(match, now);
  validateScore(score);
  const state = resultState(match, now);
  if (state === "confirmed") throw new MatchRuleError("Rezultat je već potvrđen.");
  if (state === "disputed") throw new MatchRuleError("Rezultat je sporan; odlučuje menadžer.");
  if (state === "reported" && match.result?.by !== side) {
    throw new MatchRuleError("Druga ekipa je već upisala rezultat; potvrdite ga ili ga osporite.");
  }
  return {
    result: { ...score, status: "reported", by: side, at: now.toISOString() },
    events: [{ type: "result_reported", matchId: match.id, side, ...score }],
  };
}

/** The other captain agrees with the score, or disputes it and the manager decides. */
export function answerResult(match: Scored, side: Side, agrees: boolean, now: Date): ResultChange {
  const { result } = match;
  if (!result || resultState(match, now) !== "reported") {
    throw new MatchRuleError("Nema rezultata koji čeka potvrdu.");
  }
  if (result.by === side) throw new MatchRuleError("Rezultat čeka potvrdu druge ekipe.");
  return agrees
    ? {
        result: { ...result, status: "confirmed" },
        events: [{ type: "result_confirmed", matchId: match.id, side }],
      }
    : {
        result: { ...result, status: "disputed" },
        events: [{ type: "result_disputed", matchId: match.id, side }],
      };
}

/** The manager's score is final; it also replaces the registered score of a late cancellation. */
export function setResultByManager(match: Scored, score: Score, now: Date): ResultChange {
  if (match.status !== "late_cancelled") {
    if (!PLAYED.includes(match.status)) {
      throw new MatchRuleError("Za ovaj meč se ne upisuje rezultat.");
    }
    assertStarted(match, now);
  }
  validateScore(score);
  return {
    result: { ...score, status: "confirmed", by: "manager", at: now.toISOString() },
    events: [{ type: "result_set", matchId: match.id, ...score }],
  };
}

/** The score the standings count: a result that stands, or the forfeit of a late cancellation. */
export function finalScore(match: Scored, now: Date): Score | null {
  if (match.result && resultState(match, now) === "confirmed") {
    return { home: match.result.home, away: match.result.away };
  }
  if (match.status === "late_cancelled" && match.cancelledBy) {
    return match.cancelledBy === "home"
      ? { home: 0, away: FORFEIT_GOALS }
      : { home: FORFEIT_GOALS, away: 0 };
  }
  return null;
}
