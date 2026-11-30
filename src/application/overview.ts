import { isConfirmedBy, matchStart, type Side } from "@/domain/matches/match";
import {
  formatDeadline,
  newSlotProposalMessage,
  reminderMessage,
} from "@/domain/messaging/messages";
import type { SlotRef } from "@/domain/scheduling/slots";
import {
  formatDateLong,
  formatDateShort,
  formatDayMonth,
  isoWeekday,
  onWeekday,
  weekdayName,
  weekdayShort,
} from "@/domain/time/calendar";
import { roundDeadlines } from "@/domain/venue/venue-settings";
import { captainLink } from "./captain";
import { AppError, requireFound } from "./errors";
import type { Court, Deps, League, MatchRecord, PreparedDelivery, Round, Team } from "./ports";
import { roundNumberAt, today } from "./rounds";

type WeekContext = {
  leagues: League[];
  rounds: Round[];
  matches: MatchRecord[];
  teams: Map<string, Team>;
  courts: Court[];
};

async function currentWeek(deps: Deps, venueId: string): Promise<WeekContext> {
  const date = today(deps);
  const [leagues, allRounds, teams, courts] = await Promise.all([
    deps.repos.leagues.list(venueId),
    deps.repos.rounds.list(venueId),
    deps.repos.teams.list(venueId),
    deps.repos.courts.list(venueId),
  ]);
  const rounds = allRounds.filter((round) => {
    const league = leagues.find((candidate) => candidate.id === round.leagueId);
    return league && round.status === "sent" && round.number === roundNumberAt(league, date);
  });
  const matches = (
    await Promise.all(
      rounds.map((round) => deps.repos.matches.list(venueId, { roundId: round.id })),
    )
  ).flat();
  return {
    leagues,
    rounds,
    matches: matches.filter((match) => match.status !== "postponed"),
    teams: new Map(teams.map((team) => [team.id, team])),
    courts,
  };
}

async function isForwarded(deps: Deps, venueId: string, match: MatchRecord): Promise<boolean> {
  const events = await deps.repos.events.list(venueId, match.id);
  const proposed = events.findLastIndex((event) => event.type === "new_slot_proposed");
  const forwarded = events.findLastIndex((event) => event.type === "proposal_forwarded");
  return forwarded > proposed;
}

function courtLabel(courts: readonly Court[], slot: SlotRef): string {
  return courts.find((court) => court.id === slot.courtId)?.name ?? "";
}

function slotPhrase(courts: readonly Court[], slot: SlotRef): string {
  const court = courtLabel(courts, slot).toLowerCase();
  return `${formatDateLong(slot.date).toLowerCase()} u ${slot.time}, ${court}`;
}

export type OverviewAction = {
  kind: "needs_decision" | "new_slot_proposal" | "late_cancellation";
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
};

export type WaitingRow = {
  matchId: string;
  teamId: string;
  teamName: string;
  leagueName: string;
  detail: string;
};

export async function getOverview(deps: Deps, venueId: string) {
  const venue = requireFound(await deps.repos.venues.get(venueId), "Balon nije pronađen.");
  const week = await currentWeek(deps, venueId);
  const date = today(deps);
  const leagueName = (id: string) => week.leagues.find((league) => league.id === id)?.name ?? "";
  const teamName = (id: string) => week.teams.get(id)?.name ?? "—";

  const actions: OverviewAction[] = [];
  const waiting: WaitingRow[] = [];
  let confirmed = 0;
  let waitingMatches = 0;

  for (const match of week.matches) {
    const home = teamName(match.homeTeamId);
    const away = teamName(match.awayTeamId);
    const base = {
      matchId: match.id,
      roundId: match.roundId,
      roundNumber: week.rounds.find((round) => round.id === match.roundId)?.number ?? 0,
      leagueId: match.leagueId,
      leagueName: leagueName(match.leagueId),
      matchLabel: `${home} – ${away}`,
      notifyTeamName: null,
    };

    if (match.status === "confirmed") {
      confirmed += 1;
      continue;
    }
    if (match.status === "needs_decision") {
      const slot = match.slot;
      actions.push({
        ...base,
        kind: "needs_decision",
        title: `Traži odluku · ${base.leagueName}`,
        text: slot
          ? `Nijedan slobodan termin ne odgovara obema ekipama. Planirano: ${slotPhrase(week.courts, slot)}.`
          : "Ekipe nemaju zajednički termin u ovom kolu.",
      });
      continue;
    }
    if (match.status === "late_cancelled") {
      if (match.depositUsed || !match.slot) continue;
      const events = await deps.repos.events.list(venueId, match.id);
      const cancelled = events.findLast((event) => event.type === "late_cancellation");
      const hours = cancelled
        ? Math.max(
            0,
            Math.round(
              (matchStart(match.slot).getTime() - Date.parse(cancelled.createdAt)) / 3_600_000,
            ),
          )
        : null;
      const by = match.cancelledBy === "home" ? home : away;
      actions.push({
        ...base,
        kind: "late_cancellation",
        title: `Kasno otkazivanje · ${base.leagueName}`,
        text:
          `Ekipa ${by} je otkazala${hours === null ? "" : ` ${hours} h pre meča`}, depozit se zadržava. ` +
          `Termin ostaje prazan: ${slotPhrase(week.courts, match.slot)}.`,
      });
      continue;
    }
    if (match.status === "reschedule_proposed" && match.proposedSlot && match.proposedBy) {
      if (!(await isForwarded(deps, venueId, match))) {
        const proposer = match.proposedBy === "home" ? home : away;
        const other = match.proposedBy === "home" ? away : home;
        const original = match.slot
          ? `${onWeekday(isoWeekday(match.slot.date))} u ${match.slot.time}`
          : "u dogovorenom terminu";
        actions.push({
          ...base,
          kind: "new_slot_proposal",
          title: `Novi predlog termina · ${base.leagueName}`,
          text:
            `Ekipa ${proposer} ne može ${original} i predlaže novi termin: ` +
            `${slotPhrase(week.courts, match.proposedSlot)}. Ekipa ${other} još ne zna za predlog.`,
          notifyTeamName: other,
        });
        continue;
      }
    }
    if (match.status === "pending" || match.status === "reschedule_proposed") {
      waitingMatches += 1;
      for (const side of ["home", "away"] as const satisfies Side[]) {
        if (isConfirmedBy(match, side)) continue;
        const teamId = side === "home" ? match.homeTeamId : match.awayTeamId;
        const opponent = side === "home" ? away : home;
        const slot = match.proposedSlot ?? match.slot;
        waiting.push({
          matchId: match.id,
          teamId,
          teamName: teamName(teamId),
          leagueName: base.leagueName,
          detail: `${base.leagueName} · protiv ${opponent}${
            slot ? ` · ${weekdayShort(isoWeekday(slot.date))} ${slot.time}` : ""
          }`,
        });
      }
    }
  }

  const numbers = [...new Set(week.rounds.map((round) => round.number))].sort((a, b) => a - b);
  const roundLabel =
    numbers.length === 0
      ? "Nema kola ove nedelje"
      : `${numbers.length === 1 ? `Kolo ${numbers[0]}` : `Kola ${numbers.join(", ")}`} · sve lige`;

  const firstRound = week.rounds[0];
  const deadlines = firstRound ? roundDeadlines(firstRound.weekStart, venue.settings) : null;
  const deadlineLabel = deadlines
    ? deadlines.confirmByDate === date
      ? `rok danas u ${deadlines.confirmByTime}`
      : `rok ${formatDateShort(deadlines.confirmByDate)} u ${deadlines.confirmByTime}`
    : null;
  const reminderDue = deadlines
    ? deadlines.confirmBy.getTime() - deps.clock.now().getTime() <=
      venue.settings.reminderHoursBeforeDeadline * 3_600_000
    : false;

  return {
    venue,
    dateLabel: `${weekdayName(isoWeekday(date))}, ${formatDayMonth(date)}`,
    roundLabel,
    kpis: {
      confirmed,
      waiting: waitingMatches,
      action: actions.length,
      total: week.matches.length,
    },
    actions,
    waiting,
    deadlineLabel,
    reminderDue,
    channelLabel: deps.channel.label,
  };
}

async function loadMatchWithRound(deps: Deps, venueId: string, matchId: string) {
  const match = requireFound(await deps.repos.matches.get(venueId, matchId), "Meč nije pronađen.");
  const round = requireFound(
    await deps.repos.rounds.get(venueId, match.roundId),
    "Kolo nije pronađeno.",
  );
  const venue = requireFound(await deps.repos.venues.get(venueId), "Balon nije pronađen.");
  const courts = await deps.repos.courts.list(venueId);
  return { match, round, venue, courts };
}

async function team(deps: Deps, venueId: string, teamId: string) {
  return requireFound(await deps.repos.teams.get(venueId, teamId), "Ekipa nije pronađena.");
}

export async function forwardProposal(
  deps: Deps,
  venueId: string,
  matchId: string,
): Promise<PreparedDelivery> {
  const { match, courts } = await loadMatchWithRound(deps, venueId, matchId);
  if (match.status !== "reschedule_proposed" || !match.proposedSlot || !match.proposedBy) {
    throw new AppError("Za ovaj meč nema novog predloga.");
  }
  const proposer = await team(
    deps,
    venueId,
    match.proposedBy === "home" ? match.homeTeamId : match.awayTeamId,
  );
  const other = await team(
    deps,
    venueId,
    match.proposedBy === "home" ? match.awayTeamId : match.homeTeamId,
  );
  const message = newSlotProposalMessage({
    recipient: { name: other.captainName, phone: other.captainPhone },
    proposerName: proposer.name,
    slot: { ...match.proposedSlot, courtName: courtLabel(courts, match.proposedSlot) },
    link: captainLink(deps, other),
  });
  const delivery = deps.channel.prepare(message);
  await deps.repos.messages.append(venueId, {
    kind: message.kind,
    channel: deps.channel.channel,
    recipientName: other.captainName,
    recipientPhone: other.captainPhone,
    body: message.body,
    matchId,
  });
  await deps.repos.events.append(venueId, [
    {
      matchId,
      actor: "manager",
      event: { type: "proposal_forwarded", matchId },
      channel: deps.channel.channel,
    },
  ]);
  return delivery;
}

export async function markDepositUsed(deps: Deps, venueId: string, matchId: string) {
  const { match } = await loadMatchWithRound(deps, venueId, matchId);
  if (match.status !== "late_cancelled") throw new AppError("Meč nije kasno otkazan.");
  await deps.repos.matches.save({ ...match, depositUsed: true });
  await deps.repos.events.append(venueId, [
    { matchId, actor: "manager", event: { type: "deposit_used", matchId }, channel: "app" },
  ]);
}

export async function remindTeam(
  deps: Deps,
  venueId: string,
  matchId: string,
  teamId: string,
): Promise<PreparedDelivery> {
  const { match, round, venue, courts } = await loadMatchWithRound(deps, venueId, matchId);
  if (teamId !== match.homeTeamId && teamId !== match.awayTeamId) {
    throw new AppError("Ekipa ne igra ovaj meč.");
  }
  const recipient = await team(deps, venueId, teamId);
  const opponent = await team(
    deps,
    venueId,
    teamId === match.homeTeamId ? match.awayTeamId : match.homeTeamId,
  );
  const slot = match.proposedSlot ?? match.slot;
  if (!slot) throw new AppError("Meč još nema termin.");
  const deadlines = roundDeadlines(round.weekStart, venue.settings);
  const message = reminderMessage({
    recipient: { name: recipient.name, phone: recipient.captainPhone },
    opponentName: opponent.name,
    slot: { ...slot, courtName: courtLabel(courts, slot) },
    deadline: { date: deadlines.confirmByDate, time: deadlines.confirmByTime },
    link: captainLink(deps, recipient),
  });
  await deps.repos.messages.append(venueId, {
    kind: message.kind,
    channel: deps.channel.channel,
    recipientName: recipient.captainName,
    recipientPhone: recipient.captainPhone,
    body: message.body,
    matchId,
  });
  return deps.channel.prepare(message);
}

export async function remindAll(deps: Deps, venueId: string): Promise<PreparedDelivery> {
  const overview = await getOverview(deps, venueId);
  if (overview.waiting.length === 0) throw new AppError("Sve ekipe su potvrdile.");
  const venue = overview.venue;
  const week = await currentWeek(deps, venueId);
  const firstRound = week.rounds[0]!;
  const deadlines = roundDeadlines(firstRound.weekStart, venue.settings);
  const names = [...new Set(overview.waiting.map((row) => row.teamName))].join(", ");
  const text =
    `Podsetnik: još nisu potvrdile ekipe ${names}. ` +
    `Potvrdite meč preko svog ličnog linka do ${formatDeadline({
      date: deadlines.confirmByDate,
      time: deadlines.confirmByTime,
    })}.`;
  await deps.repos.messages.append(venueId, {
    kind: "group_reminder",
    channel: deps.channel.channel,
    recipientName: "Grupa kapitena",
    recipientPhone: null,
    body: text,
    matchId: null,
  });
  return deps.channel.prepareBroadcast(text);
}
