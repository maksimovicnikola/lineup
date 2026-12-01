import {
  confirmOnBehalf,
  isConfirmedBy,
  matchStart,
  otherSide,
  sideOf,
  teamOn,
  type Side,
} from "@/domain/matches/match";
import {
  formatDeadline,
  formatMessageSlot,
  newSlotProposalMessage,
  reminderMessage,
} from "@/domain/messaging/messages";
import { isWantedPosition, WANTED_ACCUSATIVE } from "@/domain/players/free-player";
import { roundNumberAt } from "@/domain/scheduling/season";
import type { SlotRef } from "@/domain/scheduling/slots";
import {
  formatDateShort,
  formatDayMonth,
  isoWeekday,
  onWeekday,
  weekdayName,
  weekdayShort,
  type IsoDate,
  type LocalDateTime,
} from "@/domain/time/calendar";
import { roundDeadlines, type RoundDeadlines } from "@/domain/venue/venue-settings";
import { AppError } from "./errors";
import { captainLink } from "./links";
import {
  freePlayerOf,
  loadMatch,
  loadRound,
  loadTeam,
  loadVenue,
  messageSlot,
  nameMap,
  today,
} from "./lookups";
import { BY_MANAGER, recordEvents, saveChange } from "./match-changes";
import { captainRecipient, prepareGroupMessage, prepareMessage } from "./messaging";
import { disputedResults } from "./results";
import type {
  Court,
  Deps,
  League,
  MatchEventRecord,
  MatchRecord,
  PreparedDelivery,
  Round,
  Team,
  Venue,
} from "./ports";

type WeekContext = {
  venue: Venue;
  date: IsoDate;
  leagues: League[];
  /** Sent rounds played this week, at most one per league. */
  rounds: Round[];
  matches: MatchRecord[];
  teams: Map<string, Team>;
  courts: Court[];
  /** History of this week's matches, oldest first. */
  events: MatchEventRecord[];
  /** Names of the free players captains wrote to this week. */
  playerNames: Map<string, string>;
  /** Every league plays its round in the same week, so the deadlines are shared. */
  deadlines: RoundDeadlines | null;
};

async function currentWeek(deps: Deps, venueId: string): Promise<WeekContext> {
  const date = today(deps);
  const [venue, leagues, allRounds, teams, courts] = await Promise.all([
    loadVenue(deps, venueId),
    deps.repos.leagues.list(venueId),
    deps.repos.rounds.list(venueId),
    deps.repos.teams.list(venueId),
    deps.repos.courts.list(venueId),
  ]);
  const rounds = allRounds.filter((round) => {
    const league = leagues.find((candidate) => candidate.id === round.leagueId);
    return (
      league !== undefined &&
      round.status === "sent" &&
      round.number === roundNumberAt(league.startDate, date)
    );
  });
  const matches = (
    await Promise.all(
      rounds.map((round) => deps.repos.matches.list(venueId, { roundId: round.id })),
    )
  )
    .flat()
    .filter((match) => match.status !== "postponed");
  const events = await deps.repos.events.list(
    venueId,
    matches.map((match) => match.id),
  );
  const contacted = events.some((event) => event.type === "free_player_contacted");
  const players = contacted ? await deps.repos.players.list(venueId) : [];
  const first = rounds[0];
  return {
    venue,
    date,
    leagues,
    rounds,
    matches,
    teams: new Map(teams.map((team) => [team.id, team])),
    courts,
    events,
    playerNames: nameMap(players),
    deadlines: first ? roundDeadlines(first.weekStart, venue.settings) : null,
  };
}

function teamName(week: WeekContext, teamId: string): string {
  return week.teams.get(teamId)?.name ?? "—";
}

function leagueName(week: WeekContext, leagueId: string): string {
  return week.leagues.find((league) => league.id === leagueId)?.name ?? "";
}

/** "utorak, 8. dec u 21:00, teren 2" */
function slotPhrase(week: WeekContext, slot: SlotRef): string {
  return formatMessageSlot(messageSlot(week.courts, slot)).toLowerCase();
}

export type OverviewAction = {
  kind: "needs_decision" | "new_slot_proposal" | "late_cancellation" | "overdue";
  matchId: string;
  roundId: string;
  roundNumber: number;
  leagueId: string;
  leagueName: string;
  title: string;
  matchLabel: string;
  text: string;
  /** Team that still has to hear about a proposal. */
  notifyTeamName: string | null;
  /** Past the second deadline: the button that confirms for the captains who did not answer. */
  confirmLabel: string | null;
};

export type WaitingRow = {
  matchId: string;
  teamId: string;
  teamName: string;
  leagueId: string;
  detail: string;
};

/** The manager forwarded the latest proposal to the other captain. */
function isForwarded(history: readonly MatchEventRecord[]): boolean {
  const proposed = history.findLastIndex((event) => event.type === "new_slot_proposed");
  return history.findLastIndex((event) => event.type === "proposal_forwarded") > proposed;
}

function hoursBeforeStart(slot: SlotRef, at: string): number {
  return Math.max(0, Math.round((matchStart(slot).getTime() - Date.parse(at)) / 3_600_000));
}

function isWaiting(match: MatchRecord): boolean {
  return match.status === "pending" || match.status === "reschedule_proposed";
}

/** The second deadline has passed and a captain still has not answered. */
function isOverdue(match: MatchRecord, week: WeekContext, now: Date): boolean {
  return isWaiting(match) && week.deadlines !== null && week.deadlines.escalateAt <= now;
}

function overdueText(match: MatchRecord, week: WeekContext, missing: readonly string[]): string {
  const next = "Potvrdite u ime ekipe, postavite drugi termin ili prebacite meč u sledeće kolo.";
  if (match.status === "reschedule_proposed" && match.proposedSlot && match.proposedBy) {
    const proposer = teamName(week, teamOn(match, match.proposedBy));
    return (
      `Ekipa ${missing.join(" i ")} nije odgovorila na predlog ekipe ${proposer}: ` +
      `${slotPhrase(week, match.proposedSlot)}. ${next}`
    );
  }
  const slot = match.slot ? `: ${slotPhrase(week, match.slot)}` : "";
  const who = missing.length === 1 ? `Ekipa ${missing[0]}` : "Nijedna ekipa";
  return `${who} nije potvrdila termin${slot}. ${next}`;
}

function actionFor(match: MatchRecord, week: WeekContext, now: Date): OverviewAction | null {
  const home = teamName(week, match.homeTeamId);
  const away = teamName(week, match.awayTeamId);
  const league = leagueName(week, match.leagueId);
  const history = week.events.filter((event) => event.matchId === match.id);
  const base = {
    matchId: match.id,
    roundId: match.roundId,
    roundNumber: week.rounds.find((round) => round.id === match.roundId)?.number ?? 0,
    leagueId: match.leagueId,
    leagueName: league,
    matchLabel: `${home} – ${away}`,
    notifyTeamName: null,
    confirmLabel: null,
  };

  if (match.status === "needs_decision") {
    return {
      ...base,
      kind: "needs_decision",
      title: `Traži odluku · ${league}`,
      text: match.slot
        ? `Nijedan slobodan termin ne odgovara obema ekipama. Planirano: ${slotPhrase(week, match.slot)}.`
        : "Ekipe nemaju zajednički termin u ovom kolu.",
    };
  }
  if (match.status === "late_cancelled" && match.slot && !match.depositUsed) {
    const cancelled = history.findLast((event) => event.type === "late_cancellation");
    const hours = cancelled
      ? ` ${hoursBeforeStart(match.slot, cancelled.createdAt)} h pre meča`
      : "";
    const by = match.cancelledBy === "home" ? home : away;
    return {
      ...base,
      kind: "late_cancellation",
      title: `Kasno otkazivanje · ${league}`,
      text:
        `Ekipa ${by} je otkazala${hours}, depozit se zadržava. ` +
        `Termin ostaje prazan: ${slotPhrase(week, match.slot)}.`,
    };
  }
  if (isOverdue(match, week, now)) {
    const sides: readonly Side[] = ["home", "away"];
    const missing = sides
      .filter((side) => !isConfirmedBy(match, side))
      .map((side) => teamName(week, teamOn(match, side)));
    return {
      ...base,
      kind: "overdue",
      title: `Rok je prošao · ${league}`,
      text: overdueText(match, week, missing),
      confirmLabel:
        missing.length === 1 ? `Potvrdi u ime ekipe ${missing[0]}` : "Potvrdi u ime obe ekipe",
    };
  }
  if (
    match.status === "reschedule_proposed" &&
    match.proposedSlot &&
    match.proposedBy &&
    !isForwarded(history)
  ) {
    const proposer = teamName(week, teamOn(match, match.proposedBy));
    const other = teamName(week, teamOn(match, otherSide(match.proposedBy)));
    const original = match.slot
      ? `${onWeekday(isoWeekday(match.slot.date))} u ${match.slot.time}`
      : "u dogovorenom terminu";
    return {
      ...base,
      kind: "new_slot_proposal",
      title: `Novi predlog termina · ${league}`,
      text:
        `Ekipa ${proposer} ne može ${original} i predlaže novi termin: ` +
        `${slotPhrase(week, match.proposedSlot)}. Ekipa ${other} još ne zna za predlog.`,
      notifyTeamName: other,
    };
  }
  return null;
}

export type SearchRow = {
  matchId: string;
  teamId: string;
  leagueId: string;
  title: string;
  detail: string;
  /** Free players the captain wrote to, in the order they were asked. */
  contacted: string[];
};

/** Captains who wrote to free players and have not marked anyone as found yet. */
function searchRows(match: MatchRecord, week: WeekContext, now: Date): SearchRow[] {
  const { slot } = match;
  if (!slot || matchStart(slot) <= now) return [];
  if (match.status === "cancelled" || match.status === "late_cancelled") return [];
  const contacts = week.events.filter(
    (event) => event.matchId === match.id && event.type === "free_player_contacted",
  );
  const sides: readonly Side[] = ["home", "away"];
  return sides.flatMap((side) => {
    const own = contacts.filter((event) => event.payload.side === side);
    if (own.length === 0 || freePlayerOf(match, side) !== null) return [];
    const teamId = teamOn(match, side);
    const wanted = [...new Set(own.map((event) => event.payload.position))]
      .filter(isWantedPosition)
      .map((position) => WANTED_ACCUSATIVE[position]);
    const names = own.map((event) => week.playerNames.get(String(event.payload.playerId)) ?? "—");
    const opponent = teamName(week, teamOn(match, otherSide(side)));
    return [
      {
        matchId: match.id,
        teamId,
        leagueId: match.leagueId,
        title: `${teamName(week, teamId)} traži ${wanted.join(" i ") || "igrača"}`,
        detail:
          `${leagueName(week, match.leagueId)} · protiv ${opponent} · ` +
          `${weekdayShort(isoWeekday(slot.date))} ${slot.time}`,
        contacted: [...new Set(names)],
      },
    ];
  });
}

/** One row per captain who still has to confirm the match. */
function waitingRows(match: MatchRecord, week: WeekContext): WaitingRow[] {
  if (!isWaiting(match)) return [];
  const league = leagueName(week, match.leagueId);
  const slot = match.proposedSlot ?? match.slot;
  const when = slot ? ` · ${weekdayShort(isoWeekday(slot.date))} ${slot.time}` : "";
  const sides: readonly Side[] = ["home", "away"];
  return sides
    .filter((side) => !isConfirmedBy(match, side))
    .map((side) => {
      const teamId = teamOn(match, side);
      const opponent = teamName(week, teamOn(match, otherSide(side)));
      return {
        matchId: match.id,
        teamId,
        teamName: teamName(week, teamId),
        leagueId: match.leagueId,
        detail: `${league} · protiv ${opponent}${when}`,
      };
    });
}

function summarize(week: WeekContext, now: Date) {
  const actions: OverviewAction[] = [];
  const waiting: WaitingRow[] = [];
  const searching: SearchRow[] = [];
  let confirmed = 0;
  let waitingMatches = 0;
  for (const match of week.matches) {
    if (match.status === "confirmed") confirmed += 1;
    searching.push(...searchRows(match, week, now));
    const action = actionFor(match, week, now);
    if (action) {
      actions.push(action);
      continue;
    }
    const rows = waitingRows(match, week);
    if (rows.length > 0) waitingMatches += 1;
    waiting.push(...rows);
  }
  return {
    actions,
    waiting,
    searching,
    kpis: {
      confirmed,
      waiting: waitingMatches,
      action: actions.length,
      total: week.matches.length,
    },
  };
}

/** What needs the manager this week, for the overview and the league cards. */
export async function weekStatus(deps: Deps, venueId: string) {
  const week = await currentWeek(deps, venueId);
  return { ...summarize(week, deps.clock.now()), matches: week.matches };
}

function roundLabel(rounds: readonly Round[]): string {
  const numbers = [...new Set(rounds.map((round) => round.number))].sort((a, b) => a - b);
  if (numbers.length === 0) return "Nema kola ove nedelje";
  return `${numbers.length === 1 ? `Kolo ${numbers[0]}` : `Kola ${numbers.join(", ")}`} · sve lige`;
}

/** "danas u 20:00", "uto 8. dec u 08:00" */
function dayAndTime(at: LocalDateTime, today: IsoDate): string {
  return `${at.date === today ? "danas" : formatDateShort(at.date)} u ${at.time}`;
}

function deadlineLabel(week: WeekContext, now: Date): string | null {
  const { deadlines } = week;
  if (!deadlines) return null;
  if (now < deadlines.confirmBy) return `rok ${dayAndTime(deadlines.confirmDeadline, week.date)}`;
  if (now < deadlines.escalateAt) {
    return `rok je prošao · odluka ${dayAndTime(deadlines.escalateDeadline, week.date)}`;
  }
  return "rok je prošao";
}

export async function getOverview(deps: Deps, venueId: string) {
  const [week, disputes] = await Promise.all([
    currentWeek(deps, venueId),
    disputedResults(deps, venueId),
  ]);
  const now = deps.clock.now();
  const { actions, waiting, searching, kpis } = summarize(week, now);
  const hoursToDeadline = week.deadlines
    ? (week.deadlines.confirmBy.getTime() - now.getTime()) / 3_600_000
    : null;
  return {
    setupCompleted: week.venue.setupCompleted,
    dateLabel: `${weekdayName(isoWeekday(week.date))}, ${formatDayMonth(week.date)}`,
    roundLabel: roundLabel(week.rounds),
    kpis: { ...kpis, action: kpis.action + disputes.length },
    actions,
    /** Disputed scores, also from last week: a dispute often comes after the week has turned. */
    disputes,
    waiting,
    searching,
    deadlineLabel: deadlineLabel(week, now),
    /** Close to the deadline or past it: reminders matter now. */
    reminderDue:
      hoursToDeadline !== null &&
      hoursToDeadline <= week.venue.settings.reminderHoursBeforeDeadline,
    channelLabel: deps.channel.label,
  };
}

/** Past the second deadline, the manager confirms for the captains who did not answer. */
export async function confirmForTeams(deps: Deps, venueId: string, matchId: string) {
  const match = await loadMatch(deps, venueId, matchId);
  await saveChange(deps, match, confirmOnBehalf(match), BY_MANAGER);
}

export async function forwardProposal(
  deps: Deps,
  venueId: string,
  matchId: string,
): Promise<PreparedDelivery> {
  const match = await loadMatch(deps, venueId, matchId);
  if (match.status !== "reschedule_proposed" || !match.proposedSlot || !match.proposedBy) {
    throw new AppError("Za ovaj meč nema novog predloga.");
  }
  const [proposer, other, courts] = await Promise.all([
    loadTeam(deps, venueId, teamOn(match, match.proposedBy)),
    loadTeam(deps, venueId, teamOn(match, otherSide(match.proposedBy))),
    deps.repos.courts.list(venueId),
  ]);
  const message = newSlotProposalMessage({
    recipient: captainRecipient(other),
    proposerName: proposer.name,
    slot: messageSlot(courts, match.proposedSlot),
    link: captainLink(deps, other),
  });
  const delivery = await prepareMessage(deps, venueId, message, matchId);
  await recordEvents(deps, venueId, [{ type: "proposal_forwarded", matchId }], {
    actor: "manager",
    channel: deps.channel.channel,
  });
  return delivery;
}

export async function markDepositUsed(deps: Deps, venueId: string, matchId: string) {
  const match = await loadMatch(deps, venueId, matchId);
  if (match.status !== "late_cancelled") throw new AppError("Meč nije kasno otkazan.");
  await saveChange(
    deps,
    match,
    { match: { depositUsed: true }, events: [{ type: "deposit_used", matchId }] },
    BY_MANAGER,
  );
}

export async function remindTeam(
  deps: Deps,
  venueId: string,
  matchId: string,
  teamId: string,
): Promise<PreparedDelivery> {
  const match = await loadMatch(deps, venueId, matchId);
  const side = sideOf(match, teamId);
  const slot = match.proposedSlot ?? match.slot;
  if (!slot) throw new AppError("Meč još nema termin.");
  const [round, venue, courts, team, opponent] = await Promise.all([
    loadRound(deps, venueId, match.roundId),
    loadVenue(deps, venueId),
    deps.repos.courts.list(venueId),
    loadTeam(deps, venueId, teamId),
    loadTeam(deps, venueId, teamOn(match, otherSide(side))),
  ]);
  const deadlines = roundDeadlines(round.weekStart, venue.settings);
  const message = reminderMessage({
    recipient: captainRecipient(team),
    teamName: team.name,
    opponentName: opponent.name,
    slot: messageSlot(courts, slot),
    deadline: deps.clock.now() < deadlines.confirmBy ? deadlines.confirmDeadline : null,
    link: captainLink(deps, team),
  });
  return prepareMessage(deps, venueId, message, matchId);
}

export async function remindAll(deps: Deps, venueId: string): Promise<PreparedDelivery> {
  const week = await currentWeek(deps, venueId);
  const now = deps.clock.now();
  const { waiting } = summarize(week, now);
  if (waiting.length === 0 || !week.deadlines) throw new AppError("Sve ekipe su potvrdile.");
  const names = [...new Set(waiting.map((row) => row.teamName))].join(", ");
  const ask =
    now < week.deadlines.confirmBy
      ? `Potvrdite meč preko svog ličnog linka do ${formatDeadline(week.deadlines.confirmDeadline)}.`
      : "Rok je prošao: potvrdite meč preko svog ličnog linka što pre, inače odluku donosi menadžer.";
  const text = `Podsetnik: još nisu potvrdile ekipe ${names}. ${ask}`;
  return prepareGroupMessage(deps, venueId, {
    kind: "group_reminder",
    groupName: "Grupa kapitena",
    text,
  });
}
