import { renderGroupMessage } from "@/domain/messaging/messages";
import { totalRounds } from "@/domain/scheduling/season";
import type { IsoDate } from "@/domain/time/calendar";
import { roundDeadlines } from "@/domain/venue/venue-settings";
import { lacksAvailability } from "./availability";
import { AppError } from "./errors";
import { loadVenue, today } from "./lookups";
import { prepareGroupMessage } from "./messaging";
import type { Deps, League, MatchRecord, PreparedDelivery, Round } from "./ports";
import { ensureRound, publishRound, readyToSend, roundToOpen } from "./rounds";

type Opened = { league: League; round: Round | null; matches: MatchRecord[]; missing: number };
type ReadyRound = Opened & { round: Round };

/**
 * Opens the round every league works on, drafting it the first time. Leagues go one after
 * another, so a later league plans around the slots the earlier ones took.
 */
async function openRounds(deps: Deps, venueId: string): Promise<Opened[]> {
  const leagues = await deps.repos.leagues.list(venueId);
  const opened: Opened[] = [];
  for (const league of leagues) {
    const [teams, rounds] = await Promise.all([
      deps.repos.teams.list(venueId, { leagueId: league.id }),
      deps.repos.rounds.list(venueId, { leagueId: league.id }),
    ]);
    const missing = teams.filter(lacksAvailability).length;
    if (totalRounds(teams.length, league.legs) === 0) {
      opened.push({ league, round: null, matches: [], missing });
      continue;
    }
    const number = roundToOpen(league, teams.length, rounds, today(deps));
    const round = await ensureRound(deps, venueId, league, number);
    const matches = await deps.repos.matches.list(venueId, { roundId: round.id });
    opened.push({
      league,
      round,
      matches: matches.filter((match) => match.status !== "postponed"),
      missing,
    });
  }
  return opened;
}

/** Rounds of the earliest week go out together; a league already on a later week waits. */
function firstWeek(opened: readonly Opened[]): IsoDate | null {
  const weeks = opened.flatMap((item) =>
    item.round?.status === "draft" ? [item.round.weekStart] : [],
  );
  return weeks.sort()[0] ?? null;
}

function isReady(item: Opened, week: IsoDate | null): item is ReadyRound {
  return (
    item.round !== null && item.round.weekStart === week && readyToSend(item.round, item.matches)
  );
}

export type LeagueRoundRow = {
  league: { id: string; name: string };
  /** Null while the league has fewer than two teams. */
  number: number | null;
  status: Round["status"] | null;
  weekStart: IsoDate | null;
  scheduled: number;
  total: number;
  withoutSlot: number;
  missingAvailability: number;
  /** Goes out with "Odobri i pošalji sve". */
  ready: boolean;
};

export async function openAllRounds(
  deps: Deps,
  venueId: string,
): Promise<{ week: IsoDate | null; rows: LeagueRoundRow[] }> {
  const opened = await openRounds(deps, venueId);
  const week = firstWeek(opened);
  return {
    week,
    rows: opened.map((item) => ({
      league: { id: item.league.id, name: item.league.name },
      number: item.round?.number ?? null,
      status: item.round?.status ?? null,
      weekStart: item.round?.weekStart ?? null,
      scheduled: item.matches.filter((match) => match.slot).length,
      total: item.matches.length,
      withoutSlot: item.matches.filter((match) => !match.slot).length,
      missingAvailability: item.missing,
      ready: isReady(item, week),
    })),
  };
}

/** Sends every ready round of the week, with one message for the captains' group. */
export async function approveAndSendAll(
  deps: Deps,
  venueId: string,
): Promise<{ sent: string[]; skipped: string[]; delivery: PreparedDelivery }> {
  const opened = await openRounds(deps, venueId);
  const week = firstWeek(opened);
  const ready = opened.filter((item) => isReady(item, week));
  if (!week || ready.length === 0) throw new AppError("Nijedno kolo nije spremno za slanje.");
  const skipped = opened
    .filter((item) => item.round?.status === "draft" && item.round.weekStart === week)
    .filter((item) => !isReady(item, week))
    .map((item) => item.league.name);

  for (const item of ready) await publishRound(deps, venueId, item.round);
  const venue = await loadVenue(deps, venueId);
  const numbers = [...new Set(ready.map((item) => item.round.number))].sort((a, b) => a - b);
  const sent = ready.map((item) => item.league.name);
  const text = renderGroupMessage(venue.settings.groupMessageTemplate, {
    roundNumber: numbers.join(", "),
    leagueName: sent.join(", "),
    deadline: roundDeadlines(week, venue.settings).confirmDeadline,
    link: deps.baseUrl,
  });
  const delivery = await prepareGroupMessage(deps, venueId, {
    kind: "group_announcement",
    groupName: "Grupa kapitena",
    text,
  });
  return { sent, skipped, delivery };
}
