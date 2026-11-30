"use client";

import { useFormAction } from "./use-form-action";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "./Button";
import type { ButtonVariant } from "./Button";
import { FormError } from "./primitives";

export type FormState = { error: string | null; done?: boolean; message?: string };

const initial: FormState = { error: null };

/** Button that opens a modal form; closes itself when the action reports success. */
export function FormDialog({
  label,
  title,
  submitLabel,
  variant = "secondary",
  action,
  children,
}: {
  label: string;
  title: string;
  submitLabel: string;
  variant?: ButtonVariant;
  action: (state: FormState, form: FormData) => Promise<FormState>;
  children: ReactNode;
}) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [state, onSubmit, pending] = useFormAction(action, initial);

  useEffect(() => {
    if (state.done) {
      form.current?.reset();
      dialog.current?.close();
    }
  }, [state]);

  return (
    <>
      <Button variant={variant} onClick={() => dialog.current?.showModal()}>
        {label}
      </Button>
      {state.done && state.message && (
        <span role="status" className="lu-toast">
          {state.message}
        </span>
      )}
      <dialog ref={dialog} className="lu-dialog" aria-labelledby={titleId}>
        <form ref={form} onSubmit={onSubmit} className="lu-form">
          <h2 id={titleId} className="lu-section-title">
            {title}
          </h2>
          {children}
          <FormError error={state.error} />
          <div className="lu-actions">
            <Button type="submit" variant="primary" disabled={pending}>
              {submitLabel}
            </Button>
            <Button type="button" variant="secondary" onClick={() => dialog.current?.close()}>
              Odustani
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
