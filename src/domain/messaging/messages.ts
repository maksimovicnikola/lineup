import type { WantedPosition } from "../players/free-player";
import type { PhoneNumber } from "../teams/phone";
import { formatDateLong, isoWeekday, type IsoDate, type LocalTime } from "../time/calendar";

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

export type Deadline = { date: IsoDate; time: LocalTime };
export type MessageSlot = { date: IsoDate; time: LocalTime; courtName: string };

const WEEKDAY_GENITIVE = [
  "ponedeljka",
  "utorka",
  "srede",
  "četvrtka",
  "petka",
  "subote",
  "nedelje",
];

/** "ponedeljka, 7. dec u 20:00" */
export function formatDeadline(deadline: Deadline): string {
  const [, dayMonth] = formatDateLong(deadline.date).split(", ");
  return `${WEEKDAY_GENITIVE[isoWeekday(deadline.date) - 1]}, ${dayMonth} u ${deadline.time}`;
}

export function formatMessageSlot(slot: MessageSlot): string {
  return `${formatDateLong(slot.date)} u ${slot.time}, ${slot.courtName}`;
}

export function renderGroupMessage(
  template: string,
  values: { roundNumber: number; leagueName: string; deadline: Deadline; link: string },
): string {
  return template
    .replaceAll("{kolo}", String(values.roundNumber))
    .replaceAll("{liga}", values.leagueName)
    .replaceAll("{rok}", formatDeadline(values.deadline))
    .replaceAll("{link}", values.link);
}

export function reminderMessage(input: {
  recipient: NeutralMessage["recipient"];
  opponentName: string;
  slot: MessageSlot;
  deadline: Deadline;
  link: string;
}): NeutralMessage {
  return {
    kind: "reminder",
    recipient: input.recipient,
    title: "Potvrdite meč",
    body:
      `${input.recipient.name} – ${input.opponentName}, ${formatMessageSlot(input.slot)}. ` +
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
  const role = input.position === "goalkeeper" ? "golman" : "igrač u polju";
  return {
    kind: "player_request",
    recipient: input.recipient,
    title: "Traži se igrač",
    body:
      `Zdravo, ${input.recipient.name}! Ekipi ${input.teamName} fali ${role} za meč protiv ekipe ` +
      `${input.opponentName}, ${formatMessageSlot(input.slot)}. Da li možete?`,
  };
}
