"use client";

import type { ActionResult } from "./action-result";
import { copyText } from "./browser";
import { buttonClass } from "./Button";
import { errorOf, FeedbackButton } from "./FeedbackButton";

export function CopyButton({ value, label }: { value: string; label: string }) {
  return (
    <FeedbackButton
      className={buttonClass({ variant: "item" })}
      run={async () => ({
        note: (await copyText(value)) ? "Kopirano." : `Kopirajte ručno: ${value}`,
      })}
    >
      {label}
    </FeedbackButton>
  );
}

/** Replaces the captain's link (the old one stops working at once) and copies the new one. */
export function RegenerateLinkButton({ action }: { action: () => Promise<ActionResult<string>> }) {
  return (
    <FeedbackButton
      className={buttonClass({ variant: "item-secondary" })}
      confirm="Stari link odmah prestaje da važi. Napraviti novi link?"
      run={async () => {
        const result = await action();
        if (!result.ok) return errorOf(result);
        return {
          note: (await copyText(result.data))
            ? "Novi link je kopiran. Pošaljite ga kapitenu."
            : `Novi link: ${result.data}`,
        };
      }}
    >
      Novi link
    </FeedbackButton>
  );
}
