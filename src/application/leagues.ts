import { count, NOUN, pluralForm } from "@/domain/text/plural";
import { formatDateShort } from "@/domain/time/calendar";
import type { Deps } from "./ports";
import { getOverview } from "./overview";
import { roundNumberAt, roundToOpen, today, totalRounds } from "./rounds";

export type LeagueStatus = "action" | "late" | "waiting" | "confirmed" | "not_sent" | "not_started";

export const LEAGUE_STATUS_LABEL: Record<LeagueStatus, string> = {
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

export async function listLeagues(deps: Deps, venueId: string) {
  const [leagues, teams, rounds, overview] = await Promise.all([
    deps.repos.leagues.list(venueId),
    deps.repos.teams.list(venueId),
    deps.repos.rounds.list(venueId),
    getOverview(deps, venueId),
  ]);
  const date = today(deps);

  const cards = await Promise.all(
    leagues.map(async (league) => {
      const teamCount = teams.filter((team) => team.leagueId === league.id).length;
      const total = totalRounds(teamCount, league.legs);
      const roundNumber = Math.min(roundNumberAt(league, date), total);
      const current = rounds.find(
        (round) => round.leagueId === league.id && round.number === roundNumber,
      );
      const actions = overview.actions.filter((action) => action.leagueId === league.id);
      const decisions = actions.filter((action) => action.kind !== "late_cancellation");
      const late = actions.find((action) => action.kind === "late_cancellation");
      const waiting = overview.waiting.filter((row) => row.leagueName === league.name);

      let status: LeagueStatus;
      let detail: string;
      if (roundNumber < 1) {
        status = "not_started";
        detail = `Prvo kolo ${formatDateShort(league.startDate)}`;
      } else if (!current || current.status !== "sent") {
        status = "not_sent";
        detail = `Kolo ${roundNumber} još nije poslato`;
      } else if (decisions.length > 0) {
        status = "action";
        detail = matchesNeedDecision(decisions.length);
      } else if (late) {
        status = "late";
        detail = `${late.matchLabel}: kasno otkazivanje`;
      } else if (waiting.length > 0) {
        status = "waiting";
        detail = captainsWaiting(waiting.length);
      } else {
        status = "confirmed";
        const matches = await deps.repos.matches.list(venueId, { roundId: current.id });
        detail = allConfirmed(matches.filter((match) => match.status === "confirmed").length);
      }

      return {
        id: league.id,
        name: league.name,
        teamsLabel: `${count(teamCount, NOUN.team)} · ${league.legs === 1 ? "jedan krug" : "dva kruga"}`,
        roundNumber: Math.max(roundNumber, 0),
        totalRounds: total,
        openRound: teamCount >= 2 ? await roundToOpen(deps, venueId, league.id) : null,
        status,
        statusLabel: LEAGUE_STATUS_LABEL[status],
        detail,
      };
    }),
  );

  return {
    summary: `${count(leagues.length, NOUN.league)} · ${count(teams.length, NOUN.team)}`,
    leagues: cards,
  };
}
