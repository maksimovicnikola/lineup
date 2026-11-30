"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "./action-result";
import { copyText } from "./browser";

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [note, setNote] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        className="rf-item__action"
        onClick={async () =>
          setNote((await copyText(value)) ? "Kopirano." : `Kopirajte ručno: ${value}`)
        }
      >
        {label}
      </button>
      {note && (
        <span role="status" className="lu-toast">
          {note}
        </span>
      )}
    </>
  );
}

/** Replaces the captain's link (the old one stops working at once) and copies the new one. */
export function RegenerateLinkButton({ action }: { action: () => Promise<ActionResult<string>> }) {
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        className="rf-btn rf-btn--secondary"
        disabled={pending}
        onClick={() => {
          if (!window.confirm("Stari link odmah prestaje da važi. Napraviti novi link?")) return;
          startTransition(async () => {
            const result = await action();
            if (!result.ok) {
              setNote(result.error);
              return;
            }
            setNote(
              (await copyText(result.data))
                ? "Novi link je kopiran. Pošaljite ga kapitenu."
                : `Novi link: ${result.data}`,
            );
          });
        }}
      >
        Novi link
      </button>
      {note && (
        <span role="status" className="lu-toast">
          {note}
        </span>
      )}
    </>
  );
}
