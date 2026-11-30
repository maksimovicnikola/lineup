import type { ChannelAdapter, PreparedDelivery } from "@/application/ports";
import type { NeutralMessage } from "@/domain/messaging/messages";

/**
 * Pilot channel: the manager or captain sends the message from their own Viber. Viber's chat
 * deep link cannot prefill text, so the UI copies the text first and then opens the chat.
 */
export class ManualViberChannel implements ChannelAdapter {
  readonly channel = "viber";
  readonly label = "Viber";

  prepare(message: NeutralMessage): PreparedDelivery {
    const phone = message.recipient.phone;
    return {
      channel: this.channel,
      channelLabel: this.label,
      url: phone ? `viber://chat?number=${encodeURIComponent(phone)}` : null,
      text: message.body,
    };
  }

  prepareBroadcast(text: string): PreparedDelivery {
    return {
      channel: this.channel,
      channelLabel: this.label,
      url: `viber://forward?text=${encodeURIComponent(text)}`,
      text,
    };
  }
}
