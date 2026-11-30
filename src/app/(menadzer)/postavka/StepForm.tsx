"use client";

import { useFormAction } from "@/ui/use-form-action";
import { type ReactNode } from "react";
import { Button, ButtonLink } from "@/ui/Button";
import type { FormState } from "@/ui/FormDialog";
import { FormError } from "@/ui/primitives";

const initial: FormState = { error: null };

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
  const [state, onSubmit, pending] = useFormAction(action, initial);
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
