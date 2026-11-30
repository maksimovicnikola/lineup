import { POSITION_LABEL, type WantedPosition } from "../players/free-player";
import type { PhoneNumber } from "../teams/phone";
import {
  formatDateLong,
  formatDayMonthShort,
  isoWeekday,
  weekdayGenitive,
  type LocalDateTime,
} from "../time/calendar";

/**
 * Channel-neutral message. A channel adapter turns it into a Viber chat, a WhatsApp template,
 * an SMS or a push notification; nothing here names a channel.
 */
export type NeutralMessage = {
  kind: "group_announcement" | "reminder" | "new_slot_proposal" | "player_request" | "direct";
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

export function renderGroupMessage(
  template: string,
  values: { roundNumber: number; leagueName: string; deadline: LocalDateTime; link: string },
): string {
  return template
    .replaceAll("{kolo}", String(values.roundNumber))
    .replaceAll("{liga}", values.leagueName)
    .replaceAll("{rok}", formatDeadline(values.deadline))
    .replaceAll("{link}", values.link);
}

export function reminderMessage(input: {
  recipient: NeutralMessage["recipient"];
  teamName: string;
  opponentName: string;
  slot: MessageSlot;
  deadline: LocalDateTime;
  link: string;
}): NeutralMessage {
  return {
    kind: "reminder",
    recipient: input.recipient,
    title: "Potvrdite meč",
    body:
      `${input.teamName} – ${input.opponentName}, ${formatMessageSlot(input.slot)}. ` +
      `Potvrdite do ${formatDeadline(input.deadline)}: ${input.link}`,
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
