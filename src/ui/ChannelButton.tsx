"use client";

import { useState, useTransition } from "react";
import type { ActionResult, Delivery } from "./action-result";
import { copyText, openUrl } from "./browser";
import { buttonClass, type ButtonVariant } from "./Button";

type Props = {
  label: string;
  variant?: ButtonVariant | "item";
  size?: "m" | "l";
  block?: boolean;
};

async function deliver(delivery: Delivery): Promise<string | null> {
  let note: string | null = null;
  if (delivery.text) {
    const copied = await copyText(delivery.text);
    note = copied
      ? `Tekst je kopiran. Nalepite ga u ${delivery.channelLabel}.`
      : `Kopirajte tekst ručno: ${delivery.text}`;
  }
  if (delivery.url) openUrl(delivery.url);
  return note;
}

function classFor({ variant = "strong", size = "m", block }: Props) {
  return variant === "item" ? "rf-item__action" : buttonClass({ variant, size, block });
}

/** Copies the prepared text (the channel cannot prefill it) and opens the chat. */
export function ChannelButton(props: Props & { delivery: Delivery }) {
  const [note, setNote] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        className={classFor(props)}
        onClick={async () => setNote(await deliver(props.delivery))}
      >
        {props.label}
      </button>
      {note && (
        <span role="status" className="lu-toast">
          {note}
        </span>
      )}
    </>
  );
}

/** Same as ChannelButton, but the message is prepared (and logged) by a server action first. */
export function ChannelAction(props: Props & { action: () => Promise<ActionResult<Delivery>> }) {
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        className={classFor(props)}
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const result = await props.action();
            if (!result.ok) {
              setError(result.error);
              return;
            }
            setNote(await deliver(result.data));
          })
        }
      >
        {props.label}
      </button>
      {error && (
        <span role="alert" className="lu-error">
          {error}
        </span>
      )}
      {note && (
        <span role="status" className="lu-toast">
          {note}
        </span>
      )}
    </>
  );
}
