"use client";

import { useId, useRef, type ReactNode } from "react";
import { Button, type ButtonVariant } from "./Button";

export function DialogButton({
  label,
  title,
  variant = "secondary",
  children,
}: {
  label: string;
  title: string;
  variant?: ButtonVariant;
  children: ReactNode;
}) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button variant={variant} onClick={() => dialog.current?.showModal()}>
        {label}
      </Button>
      <dialog ref={dialog} className="lu-dialog lu-dialog--wide" aria-labelledby={titleId}>
        <div className="lu-stack">
          <div className="lu-spread">
            <h2 id={titleId} className="lu-section-title">
              {title}
            </h2>
            <Button variant="secondary" onClick={() => dialog.current?.close()}>
              Zatvori
            </Button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}
