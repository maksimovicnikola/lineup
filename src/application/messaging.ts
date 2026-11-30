import type { NeutralMessage } from "@/domain/messaging/messages";
import type { Deps, PreparedDelivery, Team } from "./ports";

export function captainRecipient(
  team: Pick<Team, "captainName" | "captainPhone">,
): NeutralMessage["recipient"] {
  return { name: team.captainName, phone: team.captainPhone };
}

/** Prepares a message to one person on the venue's channel and logs it. */
export async function prepareMessage(
  deps: Deps,
  venueId: string,
  message: NeutralMessage,
  matchId: string | null,
): Promise<PreparedDelivery> {
  await deps.repos.messages.append(venueId, {
    kind: message.kind,
    channel: deps.channel.channel,
    recipientName: message.recipient.name,
    recipientPhone: message.recipient.phone,
    body: message.body,
    matchId,
  });
  return deps.channel.prepare(message);
}

/** Prepares a message for a group chat and logs it. */
export async function prepareGroupMessage(
  deps: Deps,
  venueId: string,
  message: { kind: "group_announcement" | "group_reminder"; groupName: string; text: string },
): Promise<PreparedDelivery> {
  await deps.repos.messages.append(venueId, {
    kind: message.kind,
    channel: deps.channel.channel,
    recipientName: message.groupName,
    recipientPhone: null,
    body: message.text,
    matchId: null,
  });
  return deps.channel.prepareBroadcast(message.text);
}
