"use client";

import { useState, useTransition, type ReactNode } from "react";
import type { ActionResult } from "./action-result";
import { buttonClass, type ButtonVariant } from "./Button";

/** Button that runs a server action and shows its error next to it. */
export function ActionButton({
  action,
  children,
  variant = "secondary",
  size,
  block,
  confirm,
}: {
  action: () => Promise<ActionResult<unknown>>;
  children: ReactNode;
  variant?: ButtonVariant;
  size?: "m" | "l";
  block?: boolean;
  confirm?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        className={buttonClass({ variant, size, block })}
        disabled={pending}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          startTransition(async () => {
            const result = await action();
            setError(result.ok ? null : result.error);
          });
        }}
      >
        {children}
      </button>
      {error && (
        <span role="alert" className="lu-error">
          {error}
        </span>
      )}
    </>
  );
}
