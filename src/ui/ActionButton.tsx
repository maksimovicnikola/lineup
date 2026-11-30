"use client";

import type { ReactNode } from "react";
import type { ActionResult } from "./action-result";
import { buttonClass, type ButtonVariant } from "./Button";
import { errorOf, FeedbackButton } from "./FeedbackButton";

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
  return (
    <FeedbackButton
      className={buttonClass({ variant, size, block })}
      confirm={confirm}
      run={async () => errorOf(await action())}
    >
      {children}
    </FeedbackButton>
  );
}
