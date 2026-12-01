import { matchEnd, matchStart, sideOf, teamOn, type Side } from "@/domain/matches/match";
import {
  answerResult,
  finalScore,
  reportResult,
  RESULT_STANDS_AFTER_HOURS,
  resultState,
  setResultByManager,
  type ResultChange,
  type Score,
} from "@/domain/matches/result";
import { standings } from "@/domain/matches/standings";
import { addDays, formatDateShort } from "@/domain/time/calendar";
import { loadCaptainMatch, resolveCaptain } from "./captain-session";
import { loadMatch, nameMap, today } from "./lookups";
import { BY_MANAGER, saveChange, type ChangeSource } from "./match-changes";
import type { Deps, MatchRecord, Round, Team } from "./ports";

/** A captain sees a played match without a score on the home screen this long. */
const RESULT_WINDOW_DAYS = 7;

/** Disputes older than this no longer show on the overview. */
const DISPUTE_WINDOW_DAYS = 14;

const scoreText = (score: Score) => `${score.home}:${score.away}`;

const scoreOf = (match: MatchRecord): Score | null =>
  match.result ? { home: match.result.home, away: match.result.away } : null;

const whenOf = (match: MatchRecord) =>
  match.slot ? `${formatDateShort(match.slot.date)} u ${match.slot.time}` : "bez termina";

const startOf = (match: MatchRecord) => (match.slot ? matchStart(match.slot).getTime() : 0);

function applyResult(deps: Deps, match: MatchRecord, change: ResultChange, source: ChangeSource) {
  return saveChange(
    deps,
    match,
    { match: { result: change.result }, events: change.events },
    source,
  );
}

export async function reportMatchResult(deps: Deps, token: string, matchId: string, score: Score) {
  const { match, side } = await loadCaptainMatch(deps, token, matchId);
  const change = reportResult(match, side, score, deps.clock.now());
  return applyResult(deps, match, change, { actor: side, channel: "link" });
}

/** The other captain agrees with the score, or disputes it and the manager decides. */
export async function answerMatchResult(
  deps: Deps,
  token: string,
  matchId: string,
  agrees: boolean,
) {
  const { match, side } = await loadCaptainMatch(deps, token, matchId);
  const change = answerResult(match, side, agrees, deps.clock.now());
  return applyResult(deps, match, change, { actor: side, channel: "link" });
}

/** The manager's score is final: it settles a dispute or corrects any result. */
export async function setMatchResult(deps: Deps, venueId: string, matchId: string, score: Score) {
  const match = await loadMatch(deps, venueId, matchId);
  return applyResult(deps, match, setResultByManager(match, score, deps.clock.now()), BY_MANAGER);
}

function tableOf(teams: readonly Team[], matches: readonly MatchRecord[], now: Date) {
  return standings(
    teams,
    matches.flatMap((match) => {
      const score = finalScore(match, now);
      return score ? [{ homeTeamId: match.homeTeamId, awayTeamId: match.awayTeamId, score }] : [];
    }),
  );
}

export async function captainTable(deps: Deps, token: string) {
  const session = await resolveCaptain(deps, token);
  const [teams, matches] = await Promise.all([
    deps.repos.teams.list(session.venue.id, { leagueId: session.league.id }),
    deps.repos.matches.list(session.venue.id, { leagueId: session.league.id }),
  ]);
  return {
    team: session.team,
    league: session.league,
    table: tableOf(teams, matches, deps.clock.now()),
  };
}

/**
 * The score from the team's side for its schedule, e.g. "Pobeda 3:1 · čeka potvrdu", or null
 * while there is none.
 */
export function resultLabel(match: MatchRecord, side: Side, now: Date): string | null {
  const state = resultState(match, now);
  const shown =
    state === "reported" || state === "disputed" ? scoreOf(match) : finalScore(match, now);
  if (!shown) return null;
  const ours = side === "home" ? shown.home : shown.away;
  const theirs = side === "home" ? shown.away : shown.home;
  const text = `${ours > theirs ? "Pobeda" : ours < theirs ? "Poraz" : "Nerešeno"} ${ours}:${theirs}`;
  if (state === "reported") return `${text} · čeka potvrdu`;
  if (state === "disputed") return `${text} · sporno, odlučuje menadžer`;
  return state === null ? `${text} · službeni rezultat` : text;
}

export type ResultTask = {
  matchId: string;
  roundNumber: number;
  homeName: string;
  awayName: string;
  when: string;
  /** enter: no score yet; answer: the other team entered one; waiting: this team entered one. */
  kind: "enter" | "answer" | "waiting";
  score: Score | null;
};

/** Played matches of the team whose score still needs the captain, oldest first. */
export function resultTasks(input: {
  teamId: string;
  matches: readonly MatchRecord[];
  rounds: ReadonlyMap<string, Round>;
  names: ReadonlyMap<string, string>;
  matchMinutes: number;
  now: Date;
}): ResultTask[] {
  const { teamId, matches, rounds, names, matchMinutes, now } = input;
  const since = now.getTime() - RESULT_WINDOW_DAYS * 86_400_000;
  return matches
    .filter((match) => match.status === "confirmed" || match.status === "pending")
    .flatMap((match) => {
      const round = rounds.get(match.roundId);
      if (!round || !match.slot) return [];
      const end = matchEnd(match.slot, matchMinutes).getTime();
      if (end > now.getTime()) return [];
      const state = resultState(match, now);
      const mine = match.result?.by === sideOf(match, teamId);
      const kind =
        state === null
          ? end >= since
            ? ("enter" as const)
            : null
          : state === "reported"
            ? mine
              ? ("waiting" as const)
              : ("answer" as const)
            : null;
      if (!kind) return [];
      return [
        {
          matchId: match.id,
          roundNumber: round.number,
          homeName: names.get(match.homeTeamId) ?? "—",
          awayName: names.get(match.awayTeamId) ?? "—",
          when: whenOf(match),
          kind,
          score: scoreOf(match),
        },
      ];
    })
    .sort((a, b) => a.roundNumber - b.roundNumber);
}

export type ResultRow = {
  matchId: string;
  homeName: string;
  awayName: string;
  when: string;
  score: Score | null;
  state: "upcoming" | "missing" | "reported" | "confirmed" | "disputed" | "forfeit";
  /** Who entered the score and what is left, e.g. "Upisala ekipa X · čeka potvrdu ekipe Y". */
  detail: string;
  /** The manager can enter or correct the score. */
  editable: boolean;
};

function resultRow(match: MatchRecord, names: ReadonlyMap<string, string>, now: Date): ResultRow {
  const name = (side: "home" | "away") => names.get(teamOn(match, side)) ?? "—";
  const base = {
    matchId: match.id,
    homeName: name("home"),
    awayName: name("away"),
    when: whenOf(match),
    score: scoreOf(match),
  };
  const state = resultState(match, now);
  const by = match.result?.by;
  const team = by && by !== "manager" ? name(by) : null;
  const other = by && by !== "manager" ? name(by === "home" ? "away" : "home") : null;

  if (match.status === "late_cancelled" && state === null) {
    const cancelled = match.cancelledBy ? name(match.cancelledBy) : "Ekipa";
    return {
      ...base,
      score: finalScore(match, now),
      state: "forfeit",
      detail: `Službeni rezultat: ekipa ${cancelled} je kasno otkazala`,
      editable: true,
    };
  }
  if (!match.slot || matchStart(match.slot) > now) {
    return { ...base, state: "upcoming", detail: "Još nije odigran", editable: false };
  }
  const editable = match.status === "pending" || match.status === "confirmed";
  if (state === "reported") {
    return {
      ...base,
      state: "reported",
      detail: `Upisala ekipa ${team} · čeka potvrdu ekipe ${other}`,
      editable,
    };
  }
  if (state === "disputed") {
    return {
      ...base,
      state: "disputed",
      detail: `Sporno: upisala ekipa ${team}, ekipa ${other} kaže da nije tačno`,
      editable,
    };
  }
  if (state === "confirmed") {
    const detail =
      by === "manager"
        ? "Upisao menadžer"
        : match.result?.status === "confirmed"
          ? "Potvrdile obe ekipe"
          : `Važi: ekipa ${other} ga nije osporila za ${RESULT_STANDS_AFTER_HOURS} h`;
    return { ...base, state: "confirmed", detail, editable };
  }
  return { ...base, state: "missing", detail: "Nema rezultata", editable };
}

/** Standings of one league and the results of one of its sent rounds, for the manager. */
export async function resultsBoard(
  deps: Deps,
  venueId: string,
  query: { leagueId?: string; number?: number },
) {
  const leagues = await deps.repos.leagues.list(venueId);
  const league = leagues.find((candidate) => candidate.id === query.leagueId) ?? leagues[0];
  if (!league) return { kind: "no_leagues" as const };
  const [teams, matches, rounds] = await Promise.all([
    deps.repos.teams.list(venueId, { leagueId: league.id }),
    deps.repos.matches.list(venueId, { leagueId: league.id }),
    deps.repos.rounds.list(venueId, { leagueId: league.id }),
  ]);
  const now = deps.clock.now();
  const names = nameMap(teams);
  const sent = rounds
    .filter((round) => round.status === "sent")
    .sort((a, b) => a.number - b.number);
  const started = (match: MatchRecord) => match.slot !== null && matchStart(match.slot) <= now;
  const latestPlayed = sent.findLast((round) =>
    matches.some((match) => match.roundId === round.id && started(match)),
  );
  const round =
    sent.find((candidate) => candidate.number === query.number) ?? latestPlayed ?? sent[0];
  const index = round ? sent.indexOf(round) : -1;
  return {
    kind: "board" as const,
    leagues: leagues.map(({ id, name }) => ({ id, name })),
    league: { id: league.id, name: league.name },
    table: tableOf(teams, matches, now),
    round: round
      ? {
          number: round.number,
          previous: sent[index - 1]?.number ?? null,
          next: sent[index + 1]?.number ?? null,
        }
      : null,
    rows: round
      ? matches
          .filter(
            (match) =>
              match.roundId === round.id &&
              match.status !== "postponed" &&
              match.status !== "cancelled",
          )
          .sort((a, b) => startOf(a) - startOf(b))
          .map((match) => resultRow(match, names, now))
      : [],
  };
}

export type DisputeRow = {
  matchId: string;
  leagueId: string;
  leagueName: string;
  matchLabel: string;
  homeName: string;
  awayName: string;
  score: Score;
  text: string;
};

/** Disputed scores of the last two weeks; the manager settles each with the final score. */
export async function disputedResults(deps: Deps, venueId: string): Promise<DisputeRow[]> {
  const date = today(deps);
  const [matches, teams, leagues] = await Promise.all([
    deps.repos.matches.list(venueId, { from: addDays(date, -DISPUTE_WINDOW_DAYS), to: date }),
    deps.repos.teams.list(venueId),
    deps.repos.leagues.list(venueId),
  ]);
  const now = deps.clock.now();
  const names = nameMap(teams);
  return matches.flatMap((match) => {
    const { result } = match;
    if (!result || result.by === "manager" || resultState(match, now) !== "disputed") return [];
    const homeName = names.get(match.homeTeamId) ?? "—";
    const awayName = names.get(match.awayTeamId) ?? "—";
    const team = result.by === "home" ? homeName : awayName;
    const other = result.by === "home" ? awayName : homeName;
    return [
      {
        matchId: match.id,
        leagueId: match.leagueId,
        leagueName: leagues.find((league) => league.id === match.leagueId)?.name ?? "",
        matchLabel: `${homeName} – ${awayName}`,
        homeName,
        awayName,
        score: { home: result.home, away: result.away },
        text:
          `Ekipa ${team} je upisala ${scoreText(result)}, a ekipa ${other} kaže da rezultat ` +
          `nije tačan (${whenOf(match)}). Proverite sa kapitenima i upišite tačan rezultat.`,
      },
    ];
  });
}
