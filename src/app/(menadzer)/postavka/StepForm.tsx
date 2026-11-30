"use client";

import type { ReactNode } from "react";
import { INITIAL_FORM_STATE, type FormState } from "@/ui/action-result";
import { Button, ButtonLink } from "@/ui/Button";
import { FormError } from "@/ui/primitives";
import { useFormAction } from "@/ui/use-form-action";

/** One wizard step: its fields, the way back and the submit that saves and moves on. */
export function StepForm({
  action,
  back,
  submitLabel,
  children,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  back?: { href: string; label: string };
  submitLabel: string;
  children: ReactNode;
}) {
  const [state, onSubmit, pending] = useFormAction(action, INITIAL_FORM_STATE);
  return (
    <form onSubmit={onSubmit} className="lu-stack lu-stack--lg">
      <div className="lu-card">{children}</div>
      <FormError error={state.error} />
      <div className="lu-spread">
        {back ? (
          <ButtonLink href={back.href} variant="secondary">
            {back.label}
          </ButtonLink>
        ) : (
          <span />
        )}
        <Button type="submit" variant="primary" disabled={pending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
