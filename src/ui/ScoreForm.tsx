"use client";

import { useId } from "react";
import { INITIAL_FORM_STATE, type FormState } from "./action-result";
import { Button, type ButtonVariant } from "./Button";
import { FormError } from "./primitives";
import { useFormAction } from "./use-form-action";

/** Goals of the home team, a colon, goals of the away team; each field carries the team name. */
export function ScoreForm({
  action,
  homeName,
  awayName,
  initial,
  submitLabel,
  variant = "strong",
  large = false,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  homeName: string;
  awayName: string;
  initial?: { home: number; away: number } | null;
  submitLabel: string;
  variant?: ButtonVariant;
  /** The captain's phone screen: a full-width button. */
  large?: boolean;
}) {
  const [state, onSubmit, pending] = useFormAction(action, INITIAL_FORM_STATE);
  const id = useId();
  const field = (side: "home" | "away", label: string) => (
    <label className="rf-field" htmlFor={`${id}-${side}`}>
      {label}
      <input
        id={`${id}-${side}`}
        name={side}
        type="number"
        inputMode="numeric"
        min={0}
        max={99}
        required
        defaultValue={initial?.[side]}
      />
    </label>
  );
  return (
    <form onSubmit={onSubmit} className="lu-stack">
      <div className="lu-score-entry">
        {field("home", homeName)}
        <span className="lu-score-entry__colon" aria-hidden>
          :
        </span>
        {field("away", awayName)}
      </div>
      <FormError error={state.error} />
      {state.done && state.message && (
        <p role="status" className="lu-toast">
          {state.message}
        </p>
      )}
      <div>
        <Button
          type="submit"
          variant={variant}
          size={large ? "l" : "m"}
          block={large}
          disabled={pending}
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
