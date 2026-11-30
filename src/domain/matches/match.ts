import { sameSlot, type SlotRef } from "../scheduling/slots";
import { lastDigits, type PhoneNumber } from "../teams/phone";
import { zonedToInstant } from "../time/calendar";

export type Side = "home" | "away";

export type MatchStatus =
  /** Predlog algoritma, menadžer ga još nije poslao. */
  | "draft"
  /** Poslato kapitenima, čeka potvrde. */
  | "pending"
  | "confirmed"
  /** Jedan kapiten je predložio drugi termin; čeka se drugi kapiten. */
  | "reschedule_proposed"
  /** Nijedna alternativa ne odgovara ili nema termina; odlučuje menadžer. */
  | "needs_decision"
  | "late_cancelled"
  | "cancelled"
  /** Prebačen u sledeće kolo. */
  | "postponed";

export type Match = {
  id: string;
  leagueId: string;
  roundId: string;
  homeTeamId: string;
  awayTeamId: string;
  slot: SlotRef | null;
  status: MatchStatus;
  confirmedHome: boolean;
  confirmedAway: boolean;
  proposedSlot: SlotRef | null;
  proposedBy: Side | null;
  cancelledBy: Side | null;
};

export type MatchEvent =
  | { type: "match_confirmed_by_team"; matchId: string; side: Side }
  | { type: "match_confirmed"; matchId: string }
  | { type: "new_slot_proposed"; matchId: string; side: Side; slot: SlotRef }
  | { type: "manager_decision_needed"; matchId: string; side: Side }
  | { type: "late_cancellation"; matchId: string; side: Side }
  | { type: "match_rescheduled"; matchId: string; slot: SlotRef };

export type MatchChange = { match: Match; events: MatchEvent[] };

export type CancellationPolicy = "free" | "late" | "closed";

export class MatchRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MatchRuleError";
  }
}

export function sideOf(match: Pick<Match, "homeTeamId" | "awayTeamId">, teamId: string): Side {
  if (match.homeTeamId === teamId) return "home";
  if (match.awayTeamId === teamId) return "away";
  throw new MatchRuleError("Ekipa ne igra ovaj meč.");
}

export function opponentId(
  match: Pick<Match, "homeTeamId" | "awayTeamId">,
  teamId: string,
): string {
  return sideOf(match, teamId) === "home" ? match.awayTeamId : match.homeTeamId;
}

export function isConfirmedBy(match: Match, side: Side): boolean {
  return side === "home" ? match.confirmedHome : match.confirmedAway;
}

export function matchStart(slot: SlotRef): Date {
  return zonedToInstant(slot.date, slot.time);
}

export function cancellationPolicy(match: Match, now: Date, freeHours: number): CancellationPolicy {
  if (!match.slot) return "free";
  const hoursLeft = (matchStart(match.slot).getTime() - now.getTime()) / 3_600_000;
  if (hoursLeft <= 0) return "closed";
  return hoursLeft > freeHours ? "free" : "late";
}

const ANSWERABLE: readonly MatchStatus[] = ["pending", "reschedule_proposed", "needs_decision"];

function assertAnswerable(match: Match) {
  if (!ANSWERABLE.includes(match.status) && match.status !== "confirmed") {
    throw new MatchRuleError("Meč više nije otvoren za odgovor.");
  }
}

function withConfirmation(match: Match, side: Side, value: boolean): Match {
  return side === "home" ? { ...match, confirmedHome: value } : { ...match, confirmedAway: value };
}

export function acceptByCaptain(match: Match, side: Side): MatchChange {
  assertAnswerable(match);
  if (match.status === "needs_decision") throw new MatchRuleError("Meč čeka odluku menadžera.");
  if (isConfirmedBy(match, side)) return { match, events: [] };

  let next = withConfirmation(match, side, true);
  if (next.status === "reschedule_proposed" && next.proposedSlot) {
    next = { ...next, slot: next.proposedSlot, proposedSlot: null, proposedBy: null };
  }
  const events: MatchEvent[] = [{ type: "match_confirmed_by_team", matchId: match.id, side }];
  if (next.confirmedHome && next.confirmedAway) {
    next = { ...next, status: "confirmed" };
    events.push({ type: "match_confirmed", matchId: match.id });
  }
  return { match: next, events };
}

export function proposeNewSlot(
  match: Match,
  side: Side,
  slot: SlotRef,
  now: Date,
  freeHours: number,
): MatchChange {
  assertAnswerable(match);
  if (cancellationPolicy(match, now, freeHours) !== "free") {
    throw new MatchRuleError(`Do meča je manje od ${freeHours} h; promena termina nije besplatna.`);
  }
  if (match.slot && sameSlot(match.slot, slot)) throw new MatchRuleError("Izabran je isti termin.");
  const next: Match = {
    ...match,
    status: "reschedule_proposed",
    proposedSlot: slot,
    proposedBy: side,
    confirmedHome: side === "home",
    confirmedAway: side === "away",
  };
  return { match: next, events: [{ type: "new_slot_proposed", matchId: match.id, side, slot }] };
}

export function escalateToManager(match: Match, side: Side): MatchChange {
  assertAnswerable(match);
  return {
    match: { ...match, status: "needs_decision", proposedSlot: null, proposedBy: null },
    events: [{ type: "manager_decision_needed", matchId: match.id, side }],
  };
}

export function cancelLate(
  match: Match,
  side: Side,
  enteredDigits: string,
  captainPhone: PhoneNumber,
  now: Date,
  freeHours: number,
): MatchChange {
  assertAnswerable(match);
  const policy = cancellationPolicy(match, now, freeHours);
  if (policy === "closed") throw new MatchRuleError("Meč je već počeo.");
  if (policy === "free")
    throw new MatchRuleError("Do meča je više od 24 h; izaberite drugi termin.");
  if (enteredDigits.trim() !== lastDigits(captainPhone, 3)) {
    throw new MatchRuleError("Poslednje 3 cifre telefona se ne poklapaju.");
  }
  return {
    match: { ...match, status: "late_cancelled", cancelledBy: side },
    events: [{ type: "late_cancellation", matchId: match.id, side }],
  };
}

export function rescheduleByManager(match: Match, slot: SlotRef): MatchChange {
  return {
    match: {
      ...match,
      slot,
      status: match.status === "draft" ? "draft" : "pending",
      confirmedHome: false,
      confirmedAway: false,
      proposedSlot: null,
      proposedBy: null,
      cancelledBy: null,
    },
    events: [{ type: "match_rescheduled", matchId: match.id, slot }],
  };
}

export function postpone(match: Match): MatchChange {
  return { match: { ...match, status: "postponed", slot: null }, events: [] };
}

/** Termini za "Ne možemo": slobodni, u budućnosti, i obe ekipe su prijavile dostupnost. */
export function alternativeSlots(
  match: Match,
  candidates: readonly SlotRef[],
  occupied: readonly SlotRef[],
  isAvailable: (teamId: string, slot: SlotRef) => boolean,
  now: Date,
): SlotRef[] {
  const minStart = now.getTime();
  return candidates.filter(
    (slot) =>
      !occupied.some((taken) => sameSlot(taken, slot)) &&
      !(match.slot && sameSlot(match.slot, slot)) &&
      matchStart(slot).getTime() > minStart &&
      isAvailable(match.homeTeamId, slot) &&
      isAvailable(match.awayTeamId, slot),
  );
}
