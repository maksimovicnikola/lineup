import { legsLabel, roundNumberAt, totalRounds, type Legs } from "@/domain/scheduling/season";
import { nameKey } from "@/domain/text/name-key";
import { count, NOUN, pluralForm } from "@/domain/text/plural";
import {
  formatDateShort,
  isoWeekday,
  isValidDate,
  upcomingMonday,
  type IsoDate,
} from "@/domain/time/calendar";
import { AppError } from "./errors";
import { today } from "./lookups";
import { weekStatus } from "./overview";
import type { Deps, League, Round } from "./ports";
import { roundToOpen, type LeagueOption } from "./rounds";

export type LeagueStatus = "action" | "late" | "waiting" | "confirmed" | "not_sent" | "not_started";

const LEAGUE_STATUS_LABEL: Record<LeagueStatus, string> = {
  action: "Traži odluku",
  late: "Kasno otkazivanje",
  waiting: "Čeka potvrde",
  confirmed: "Sve potvrđeno",
  not_sent: "Kolo nije poslato",
  not_started: "Sezona nije počela",
};

function allConfirmed(n: number): string {
  const form = pluralForm(n);
  if (form === "one") return n === 1 ? "Meč je potvrđen" : `Svih ${n} mečeva je potvrđeno`;
  if (form === "few") return `Sva ${n} meča su potvrđena`;
  return `Svih ${n} mečeva je potvrđeno`;
}

function captainsWaiting(n: number): string {
  const form = pluralForm(n);
  if (form === "one") return `${n} kapiten još nije potvrdio`;
  if (form === "few") return `${n} kapitena još nisu potvrdila`;
  return `${n} kapitena još nije potvrdilo`;
}

function matchesNeedDecision(n: number): string {
  return `${count(n, NOUN.match)} ${pluralForm(n) === "few" ? "traže" : "traži"} odluku`;
}

type Week = Awaited<ReturnType<typeof weekStatus>>;

async function leagueStatus(
  deps: Deps,
  league: League,
  roundNumber: number,
  current: Round | undefined,
  week: Week,
): Promise<{ status: LeagueStatus; detail: string }> {
  if (roundNumber < 1) {
    return { status: "not_started", detail: `Prvo kolo ${formatDateShort(league.startDate)}` };
  }
  if (current?.status !== "sent") {
    return { status: "not_sent", detail: `Kolo ${roundNumber} još nije poslato` };
  }
  const actions = week.actions.filter((action) => action.leagueId === league.id);
  const decisions = actions.filter((action) => action.kind !== "late_cancellation");
  if (decisions.length > 0) {
    return { status: "action", detail: matchesNeedDecision(decisions.length) };
  }
  const late = actions.find((action) => action.kind === "late_cancellation");
  if (late) return { status: "late", detail: `${late.matchLabel}: kasno otkazivanje` };
  const waiting = week.waiting.filter((row) => row.leagueId === league.id);
  if (waiting.length > 0) return { status: "waiting", detail: captainsWaiting(waiting.length) };
  // After the season the last round is no longer part of this week, so it is loaded on its own.
  const matches = await deps.repos.matches.list(league.venueId, { roundId: current.id });
  const confirmed = matches.filter((match) => match.status === "confirmed").length;
  return { status: "confirmed", detail: allConfirmed(confirmed) };
}

export async function listLeagues(deps: Deps, venueId: string) {
  const [leagues, teams, rounds, week] = await Promise.all([
    deps.repos.leagues.list(venueId),
    deps.repos.teams.list(venueId),
    deps.repos.rounds.list(venueId),
    weekStatus(deps, venueId),
  ]);
  const date = today(deps);

  const cards = await Promise.all(
    leagues.map(async (league) => {
      const teamCount = teams.filter((team) => team.leagueId === league.id).length;
      const leagueRounds = rounds.filter((round) => round.leagueId === league.id);
      const total = totalRounds(teamCount, league.legs);
      const roundNumber = Math.min(roundNumberAt(league.startDate, date), total);
      const current = leagueRounds.find((round) => round.number === roundNumber);
      const { status, detail } = await leagueStatus(deps, league, roundNumber, current, week);
      return {
        id: league.id,
        name: league.name,
        teamsLabel: `${count(teamCount, NOUN.team)} · ${legsLabel(league.legs).toLowerCase()}`,
        roundNumber: Math.max(roundNumber, 0),
        totalRounds: total,
        openRound: total > 0 ? roundToOpen(league, teamCount, leagueRounds, date) : null,
        status,
        statusLabel: LEAGUE_STATUS_LABEL[status],
        detail,
      };
    }),
  );

  return {
    summary: `${count(leagues.length, NOUN.league)} · ${count(teams.length, NOUN.team)}`,
    leagues: cards,
    newLeagueStart: upcomingMonday(date),
  };
}

export async function leagueOptions(deps: Deps, venueId: string): Promise<LeagueOption[]> {
  const leagues = await deps.repos.leagues.list(venueId);
  return leagues.map(({ id, name }) => ({ id, name }));
}

export async function createLeague(
  deps: Deps,
  venueId: string,
  input: { name: string; legs: Legs; startDate: IsoDate },
): Promise<League> {
  const name = input.name.trim();
  if (!name) throw new AppError("Unesite naziv lige.");
  if (!isValidDate(input.startDate)) throw new AppError("Unesite datum početka.");
  if (isoWeekday(input.startDate) !== 1) throw new AppError("Prvo kolo počinje u ponedeljak.");
  if (input.legs !== 1 && input.legs !== 2) throw new AppError("Izaberite jedan ili dva kruga.");
  const leagues = await deps.repos.leagues.list(venueId);
  if (leagues.some((league) => nameKey(league.name) === nameKey(name))) {
    throw new AppError("Liga sa tim nazivom već postoji.");
  }
  return deps.repos.leagues.create(venueId, { name, legs: input.legs, startDate: input.startDate });
}
