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
  | { type: "match_rescheduled"; matchId: string; slot: SlotRef }
  | { type: "match_postponed"; matchId: string };

export type MatchChange = { match: Match; events: MatchEvent[] };

export type CancellationPolicy = "free" | "late" | "closed";

export class MatchRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MatchRuleError";
  }
}

const HOLDS_SLOT: readonly MatchStatus[] = [
  "draft",
  "pending",
  "confirmed",
  "reschedule_proposed",
  "needs_decision",
];

/** The match keeps its slot, so no other match may take it. */
export function holdsSlot(status: MatchStatus): boolean {
  return HOLDS_SLOT.includes(status);
}

/** The pair has met (or one team forfeited), so they are not paired again in this leg. */
export function countsAsPlayed(status: MatchStatus): boolean {
  return holdsSlot(status) || status === "late_cancelled";
}

type Teams = Pick<Match, "homeTeamId" | "awayTeamId">;

export function sideOf(match: Teams, teamId: string): Side {
  if (match.homeTeamId === teamId) return "home";
  if (match.awayTeamId === teamId) return "away";
  throw new MatchRuleError("Ekipa ne igra ovaj meč.");
}

export function otherSide(side: Side): Side {
  return side === "home" ? "away" : "home";
}

export function teamOn(match: Teams, side: Side): string {
  return side === "home" ? match.homeTeamId : match.awayTeamId;
}

export function opponentId(match: Teams, teamId: string): string {
  return teamOn(match, otherSide(sideOf(match, teamId)));
}

export function isConfirmedBy(match: Match, side: Side): boolean {
  return side === "home" ? match.confirmedHome : match.confirmedAway;
}

export function matchStart(slot: SlotRef): Date {
  return zonedToInstant(slot.date, slot.time);
}

export function matchEnd(slot: SlotRef, matchMinutes: number): Date {
  return new Date(matchStart(slot).getTime() + matchMinutes * 60_000);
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

/** After the second deadline the manager confirms for every captain who has not answered. */
export function confirmOnBehalf(match: Match): MatchChange {
  if (match.status !== "pending" && match.status !== "reschedule_proposed") {
    throw new MatchRuleError("Meč ne čeka potvrdu.");
  }
  const sides: readonly Side[] = ["home", "away"];
  return sides
    .filter((side) => !isConfirmedBy(match, side))
    .reduce<MatchChange>(
      (change, side) => {
        const next = acceptByCaptain(change.match, side);
        return { match: next.match, events: [...change.events, ...next.events] };
      },
      { match, events: [] },
    );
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
    throw new MatchRuleError(`Do meča je više od ${freeHours} h; izaberite drugi termin.`);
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
  if (match.status === "confirmed" || match.status === "late_cancelled") {
    throw new MatchRuleError("Potvrđen ili otkazan meč se ne prebacuje.");
  }
  return {
    match: { ...match, status: "postponed", slot: null },
    events: [{ type: "match_postponed", matchId: match.id }],
  };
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
