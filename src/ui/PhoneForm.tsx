"use client";

import { useFormAction } from "./use-form-action";
import { type ReactNode } from "react";
import { Button } from "./Button";
import type { FormState } from "./FormDialog";
import { FormError } from "./primitives";

const initial: FormState = { error: null };

/** Phone screen form: fields on top, one big primary action at the bottom of the screen. */
export function PhoneForm({
  action,
  submitLabel,
  children,
  variant = "primary",
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  submitLabel: string;
  children: ReactNode;
  variant?: "primary" | "secondary";
}) {
  const [state, onSubmit, pending] = useFormAction(action, initial);
  return (
    <form onSubmit={onSubmit} className="lu-stack lu-grow">
      {children}
      <div className="lu-phone__bottom">
        <FormError error={state.error} />
        {state.done && state.message && (
          <p role="status" className="lu-toast lu-center">
            {state.message}
          </p>
        )}
        <Button type="submit" variant={variant} size="l" block disabled={pending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
