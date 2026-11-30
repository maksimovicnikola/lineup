"use client";

import { useState, useTransition, type ReactNode } from "react";
import type { ActionResult } from "./action-result";

/** What the person sees next to the button once the work is done. */
export type Feedback = { error: string } | { note: string } | null;

export function errorOf(result: ActionResult<unknown>): Feedback {
  return result.ok ? null : { error: result.error };
}

/**
 * Button that runs async work and shows its outcome next to it. Copying to the clipboard must
 * start in the click itself, so `run` is called synchronously from the handler.
 */
export function FeedbackButton({
  run,
  className,
  confirm,
  children,
}: {
  run: () => Promise<Feedback>;
  className: string;
  /** Asked first, for steps that cannot be undone. */
  confirm?: string;
  children: ReactNode;
}) {
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<Feedback>(null);
  return (
    <>
      <button
        type="button"
        className={className}
        disabled={pending}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          startTransition(async () => setFeedback(await run()));
        }}
      >
        {children}
      </button>
      {feedback && "error" in feedback && (
        <span role="alert" className="lu-error">
          {feedback.error}
        </span>
      )}
      {feedback && "note" in feedback && (
        <span role="status" className="lu-toast">
          {feedback.note}
        </span>
      )}
    </>
  );
}
