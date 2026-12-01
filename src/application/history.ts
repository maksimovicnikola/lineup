import { teamOn, type Side } from "@/domain/matches/match";
import { formatMessageSlot } from "@/domain/messaging/messages";
import type { SlotRef } from "@/domain/scheduling/slots";
import { formatDateShort, localDateTimeOf } from "@/domain/time/calendar";
import { messageSlot, nameMap } from "./lookups";
import type { Court, Deps, MatchEventRecord, MatchRecord, Round } from "./ports";

export type HistoryEntry = { id: string; when: string; text: string; via: string | null };

type Names = {
  team: (side: Side) => string;
  player: (id: unknown) => string;
  slot: (slot: SlotRef) => string;
};

function sideOf(value: unknown): Side | null {
  return value === "home" || value === "away" ? value : null;
}

function slotOf(value: unknown): SlotRef | null {
  if (typeof value !== "object" || value === null) return null;
  const { date, time, courtId } = value as Record<string, unknown>;
  return typeof date === "string" && typeof time === "string" && typeof courtId === "string"
    ? { date, time, courtId }
    : null;
}

/** "uto 8. dec u 21:05" */
function whenOf(instant: string): string {
  const local = localDateTimeOf(new Date(instant));
  return `${formatDateShort(local.date)} u ${local.time}`;
}

/** " 3:2", or nothing when the payload has no score. */
function scoreOf(payload: Record<string, unknown>): string {
  const { home, away } = payload;
  return typeof home === "number" && typeof away === "number" ? ` ${home}:${away}` : "";
}

function describe(event: MatchEventRecord, names: Names): string {
  const side = sideOf(event.payload.side);
  const team = side ? names.team(side) : "Ekipa";
  const slot = slotOf(event.payload.slot);
  const byManager = event.actor === "manager";
  switch (event.type) {
    case "match_confirmed_by_team":
      return byManager ? `Menadžer je potvrdio u ime ekipe ${team}` : `${team} je potvrdila termin`;
    case "match_confirmed":
      return "Meč je potvrđen";
    case "new_slot_proposed":
      return `${team} predlaže novi termin${slot ? `: ${names.slot(slot)}` : ""}`;
    case "manager_decision_needed":
      return `${team}: nijedan ponuđeni termin ne odgovara, odlučuje menadžer`;
    case "late_cancellation":
      return `${team} je otkazala kasno, depozit se zadržava`;
    case "match_rescheduled":
      return `Menadžer je postavio termin${slot ? `: ${names.slot(slot)}` : ""}`;
    case "match_postponed":
      return "Meč je prebačen u sledeće kolo";
    case "proposal_forwarded":
      return "Menadžer je javio predlog drugoj ekipi";
    case "deposit_used":
      return "Depozit je označen kao iskorišćen";
    case "free_player_contacted":
      return `${team} je pisala slobodnom igraču ${names.player(event.payload.playerId)}`;
    case "free_player_found":
      return `${team} je našla igrača: ${names.player(event.payload.playerId)}`;
    case "result_reported":
      return `${team} je upisala rezultat${scoreOf(event.payload)}`;
    case "result_confirmed":
      return `${team} je potvrdila rezultat`;
    case "result_disputed":
      return `${team} je osporila rezultat, odlučuje menadžer`;
    case "result_set":
      return `Menadžer je upisao rezultat${scoreOf(event.payload)}`;
    default:
      return event.type;
  }
}

/**
 * The history of each match of a sent round, oldest first, in sentences for the manager: who
 * did what, when, and through which channel.
 */
export async function roundHistory(
  deps: Deps,
  venueId: string,
  input: {
    round: Round;
    matches: readonly MatchRecord[];
    teamNames: ReadonlyMap<string, string>;
    courts: readonly Court[];
  },
): Promise<Record<string, HistoryEntry[]>> {
  const { round, matches, teamNames, courts } = input;
  if (round.status !== "sent" || matches.length === 0) return {};
  const events = await deps.repos.events.list(
    venueId,
    matches.map((match) => match.id),
  );
  const withPlayers = events.some((event) => event.type.startsWith("free_player_"));
  const playerNames = nameMap(withPlayers ? await deps.repos.players.list(venueId) : []);
  const via: Record<string, string> = {
    link: "lični link",
    app: "aplikacija",
    [deps.channel.channel]: deps.channel.label,
  };
  const sent: HistoryEntry[] = round.sentAt
    ? [
        {
          id: `sent-${round.id}`,
          when: whenOf(round.sentAt),
          text: "Kolo je poslato kapitenima",
          via: null,
        },
      ]
    : [];
  return Object.fromEntries(
    matches.map((match) => {
      const names: Names = {
        team: (side) => teamNames.get(teamOn(match, side)) ?? "—",
        player: (id) => playerNames.get(String(id)) ?? "—",
        slot: (slot) => formatMessageSlot(messageSlot(courts, slot)).toLowerCase(),
      };
      const entries = events
        .filter((event) => event.matchId === match.id)
        .map((event) => ({
          id: event.id,
          when: whenOf(event.createdAt),
          text: describe(event, names),
          via: via[event.channel] ?? event.channel,
        }));
      return [match.id, [...sent, ...entries]];
    }),
  );
}
