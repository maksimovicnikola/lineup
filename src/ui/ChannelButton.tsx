"use client";

import type { ActionResult, Delivery } from "./action-result";
import { copyText, openUrl } from "./browser";
import { buttonClass, type ButtonVariant } from "./Button";
import { errorOf, FeedbackButton, type Feedback } from "./FeedbackButton";

type Props = {
  label: string;
  variant?: ButtonVariant;
  size?: "m" | "l";
  block?: boolean;
};

/** The channel cannot prefill the message, so the text goes to the clipboard first. */
async function deliver(delivery: Delivery): Promise<Feedback> {
  let feedback: Feedback = null;
  if (delivery.text) {
    feedback = {
      note: (await copyText(delivery.text))
        ? `Tekst je kopiran. Nalepite ga u ${delivery.channelLabel}.`
        : `Kopirajte tekst ručno: ${delivery.text}`,
    };
  }
  if (delivery.url) openUrl(delivery.url);
  return feedback;
}

/**
 * Copies the prepared text and opens the chat. `onSent` records the message on the server
 * without waiting: iOS only allows copying while the tap is still being handled.
 */
export function ChannelButton({
  delivery,
  label,
  onSent,
  variant = "strong",
  ...style
}: Props & { delivery: Delivery; onSent?: () => Promise<unknown> }) {
  return (
    <FeedbackButton
      className={buttonClass({ variant, ...style })}
      run={() => {
        void onSent?.().catch(() => undefined);
        return deliver(delivery);
      }}
    >
      {label}
    </FeedbackButton>
  );
}

/** Same as ChannelButton, but the message is prepared (and logged) by a server action first. */
export function ChannelAction({
  action,
  label,
  variant = "strong",
  ...style
}: Props & { action: () => Promise<ActionResult<Delivery>> }) {
  return (
    <FeedbackButton
      className={buttonClass({ variant, ...style })}
      run={async () => {
        const result = await action();
        return result.ok ? deliver(result.data) : errorOf(result);
      }}
    >
      {label}
    </FeedbackButton>
  );
}
