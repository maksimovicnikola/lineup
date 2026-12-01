import type { Side } from "@/domain/matches/match";
import type { IsoDate } from "@/domain/time/calendar";
import { roundDeadlines } from "@/domain/venue/venue-settings";
import { loadVenue } from "./lookups";
import type { Deps, MatchEventRecord, MatchRecord, Round } from "./ports";

/** A captain answered: confirmed, proposed another slot, said nothing fits, or cancelled. */
const ANSWERS: readonly string[] = [
  "match_confirmed_by_team",
  "new_slot_proposed",
  "manager_decision_needed",
  "late_cancellation",
];

/** Steps where the manager decided instead of the captains. */
const DECISIONS: readonly string[] = [
  "match_confirmed_by_team",
  "match_rescheduled",
  "match_postponed",
];

const SIDES: readonly Side[] = ["home", "away"];

/** Rounds that reach a full schedule within this time meet the pilot's goal. */
const GOAL_HOURS = 48;

export type RoundMetrics = {
  roundId: string;
  leagueName: string;
  number: number;
  weekStart: IsoDate;
  sentAt: string;
  /** Captain answers through the link by the confirmation deadline, out of all expected. */
  answers: { onTime: number; total: number };
  /** Hours from sending the round until its last match was confirmed; null while open. */
  completedAfterHours: number | null;
  lateCancellations: number;
  managerDecisions: number;
};

function hoursBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 3_600_000);
}

function measureRound(
  round: Round & { sentAt: string },
  leagueName: string,
  matches: readonly MatchRecord[],
  events: readonly MatchEventRecord[],
  confirmBy: Date,
): RoundMetrics {
  const counted = matches.filter((match) => match.status !== "postponed");
  const historyOf = (match: MatchRecord) => events.filter((event) => event.matchId === match.id);

  const onTime = counted
    .flatMap((match) => SIDES.map((side) => ({ history: historyOf(match), side })))
    .filter(({ history, side }) =>
      history.some(
        (event) =>
          event.actor === side &&
          ANSWERS.includes(event.type) &&
          Date.parse(event.createdAt) <= confirmBy.getTime(),
      ),
    ).length;

  const open = counted.some(
    (match) =>
      match.status === "pending" ||
      match.status === "reschedule_proposed" ||
      match.status === "needs_decision",
  );
  const confirmedAt = counted
    .filter((match) => match.status === "confirmed")
    .flatMap((match) => historyOf(match).filter((event) => event.type === "match_confirmed"))
    .map((event) => event.createdAt)
    .sort();
  const last = confirmedAt.at(-1);

  return {
    roundId: round.id,
    leagueName,
    number: round.number,
    weekStart: round.weekStart,
    sentAt: round.sentAt,
    answers: { onTime, total: counted.length * SIDES.length },
    completedAfterHours: !open && last ? hoursBetween(round.sentAt, last) : null,
    lateCancellations: events.filter((event) => event.type === "late_cancellation").length,
    // Moving a match while planning is not a decision the captains could have made.
    managerDecisions: events.filter(
      (event) =>
        event.actor === "manager" &&
        DECISIONS.includes(event.type) &&
        Date.parse(event.createdAt) > Date.parse(round.sentAt),
    ).length,
  };
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]!
    : Math.round((sorted[middle - 1]! + sorted[middle]!) / 2);
}

/** The pilot's success metrics that the app can measure, per round and in total. */
export async function pilotMetrics(deps: Deps, venueId: string) {
  const [venue, leagues, rounds] = await Promise.all([
    loadVenue(deps, venueId),
    deps.repos.leagues.list(venueId),
    deps.repos.rounds.list(venueId),
  ]);
  const sent = rounds.filter(
    (round): round is Round & { sentAt: string } =>
      round.status === "sent" && round.sentAt !== null,
  );
  const sentIds = new Set(sent.map((round) => round.id));
  const matches = sent.length
    ? (await deps.repos.matches.list(venueId, {})).filter((match) => sentIds.has(match.roundId))
    : [];
  const events = await deps.repos.events.list(
    venueId,
    matches.map((match) => match.id),
  );

  const measured = sent
    .map((round) => {
      const own = matches.filter((match) => match.roundId === round.id);
      const ownIds = new Set(own.map((match) => match.id));
      return measureRound(
        round,
        leagues.find((league) => league.id === round.leagueId)?.name ?? "",
        own,
        events.filter((event) => ownIds.has(event.matchId)),
        roundDeadlines(round.weekStart, venue.settings).confirmBy,
      );
    })
    .sort((a, b) => b.sentAt.localeCompare(a.sentAt) || a.leagueName.localeCompare(b.leagueName));

  const onTime = measured.reduce((sum, round) => sum + round.answers.onTime, 0);
  const expected = measured.reduce((sum, round) => sum + round.answers.total, 0);
  const completed = measured.flatMap((round) =>
    round.completedAfterHours === null ? [] : [round.completedAfterHours],
  );
  return {
    answeredOnTime: {
      count: onTime,
      total: expected,
      rate: expected > 0 ? onTime / expected : null,
    },
    hoursToComplete: {
      median: median(completed),
      within48: completed.filter((hours) => hours <= GOAL_HOURS).length,
      complete: completed.length,
      rounds: measured.length,
    },
    lateCancellations: measured.reduce((sum, round) => sum + round.lateCancellations, 0),
    managerDecisions: measured.reduce((sum, round) => sum + round.managerDecisions, 0),
    rounds: measured,
  };
}
