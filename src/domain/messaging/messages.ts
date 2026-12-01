import { POSITION_LABEL, type WantedPosition } from "../players/free-player";
import type { PhoneNumber } from "../teams/phone";
import {
  formatDateLong,
  formatDayMonthShort,
  isoWeekday,
  onWeekday,
  weekdayGenitive,
  type LocalDateTime,
} from "../time/calendar";

/**
 * Channel-neutral message. A channel adapter turns it into a Viber chat, a WhatsApp template,
 * an SMS or a push notification; nothing here names a channel.
 */
export type NeutralMessage = {
  kind:
    | "group_announcement"
    | "reminder"
    | "availability_reminder"
    | "new_slot_proposal"
    | "player_request"
    | "slot_inquiry"
    | "direct";
  recipient: { name: string; phone: PhoneNumber | null };
  title: string;
  body: string;
  link?: string;
};

export type MessageSlot = LocalDateTime & { courtName: string };

/** "ponedeljka, 7. dec u 20:00" */
export function formatDeadline(deadline: LocalDateTime): string {
  return `${weekdayGenitive(isoWeekday(deadline.date))}, ${formatDayMonthShort(deadline.date)} u ${deadline.time}`;
}

/** "Utorak, 8. dec u 21:00, Teren 2" */
export function formatMessageSlot(slot: MessageSlot): string {
  return `${formatDateLong(slot.date)} u ${slot.time}, ${slot.courtName}`;
}

/** `roundNumber` and `leagueName` may list several, e.g. "5, 6" and "Liga A, Liga B". */
export function renderGroupMessage(
  template: string,
  values: {
    roundNumber: number | string;
    leagueName: string;
    deadline: LocalDateTime;
    link: string;
  },
): string {
  return template
    .replaceAll("{kolo}", String(values.roundNumber))
    .replaceAll("{liga}", values.leagueName)
    .replaceAll("{rok}", formatDeadline(values.deadline))
    .replaceAll("{link}", values.link);
}

/** `deadline` is null once the deadline has passed. */
export function reminderMessage(input: {
  recipient: NeutralMessage["recipient"];
  teamName: string;
  opponentName: string;
  slot: MessageSlot;
  deadline: LocalDateTime | null;
  link: string;
}): NeutralMessage {
  const ask = input.deadline
    ? `Potvrdite do ${formatDeadline(input.deadline)}`
    : "Rok za potvrdu je prošao, potvrdite što pre";
  return {
    kind: "reminder",
    recipient: input.recipient,
    title: "Potvrdite meč",
    body:
      `${input.teamName} – ${input.opponentName}, ${formatMessageSlot(input.slot)}. ` +
      `${ask}: ${input.link}`,
    link: input.link,
  };
}

/** `lock` is null once availability is locked for the coming round. */
export function availabilityReminderMessage(input: {
  recipient: NeutralMessage["recipient"];
  teamName: string;
  lock: LocalDateTime | null;
  link: string;
}): NeutralMessage {
  const until = input.lock ? `, do ${formatDeadline(input.lock)}` : "";
  return {
    kind: "availability_reminder",
    recipient: input.recipient,
    title: "Unesite dostupnost",
    body:
      `${input.teamName}: označite kada možete da igrate${until}. ` +
      `Bez toga ekipa ne dobija termin: ${input.link}`,
    link: input.link,
  };
}

export function newSlotProposalMessage(input: {
  recipient: NeutralMessage["recipient"];
  proposerName: string;
  slot: MessageSlot;
  link: string;
}): NeutralMessage {
  return {
    kind: "new_slot_proposal",
    recipient: input.recipient,
    title: "Novi predlog termina",
    body:
      `${input.proposerName} predlaže novi termin: ${formatMessageSlot(input.slot)}. ` +
      `Potvrdite ili odbijte preko linka: ${input.link}`,
    link: input.link,
  };
}

export function playerRequestMessage(input: {
  recipient: NeutralMessage["recipient"];
  teamName: string;
  opponentName: string;
  slot: MessageSlot;
  position: WantedPosition;
}): NeutralMessage {
  const role = POSITION_LABEL[input.position].toLowerCase();
  return {
    kind: "player_request",
    recipient: input.recipient,
    title: "Traži se igrač",
    body:
      `Zdravo, ${input.recipient.name}! Ekipi ${input.teamName} fali ${role} za meč protiv ekipe ` +
      `${input.opponentName}, ${formatMessageSlot(input.slot)}. Da li možete?`,
  };
}

/** Someone who saw a free slot on the venue's public page asks the venue for it. */
export function slotInquiryMessage(input: {
  recipient: NeutralMessage["recipient"];
  slot: LocalDateTime;
}): NeutralMessage {
  const { date, time } = input.slot;
  return {
    kind: "slot_inquiry",
    recipient: input.recipient,
    title: "Slobodan termin",
    body:
      `Zdravo! Na vašoj strani slobodnih termina vidim termin ` +
      `${onWeekday(isoWeekday(date))}, ${formatDayMonthShort(date)} u ${time}. Da li je još slobodan?`,
  };
}
