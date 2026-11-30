"use client";

import type { ReactNode } from "react";
import { INITIAL_FORM_STATE, type FormState } from "./action-result";
import { Button } from "./Button";
import { FormError } from "./primitives";
import { useFormAction } from "./use-form-action";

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
  const [state, onSubmit, pending] = useFormAction(action, INITIAL_FORM_STATE);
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
