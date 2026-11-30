import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";

/**
 * Reflektor Button: primary (accent, one per screen), strong, secondary (outline).
 * `item` is the compact action at the end of a list or table row; `item-secondary` is its outline.
 */
export type ButtonVariant = "primary" | "strong" | "secondary" | "item" | "item-secondary";

type Style = { variant?: ButtonVariant; size?: "m" | "l"; block?: boolean };

export function buttonClass({ variant = "secondary", size = "m", block }: Style): string {
  if (variant === "item") return "rf-item__action";
  if (variant === "item-secondary") return "rf-item__action lu-item-action--secondary";
  return ["rf-btn", `rf-btn--${variant}`, size === "l" && "rf-btn--l", block && "rf-btn--block"]
    .filter(Boolean)
    .join(" ");
}

export function Button({
  variant,
  size,
  block,
  className,
  type = "button",
  ...props
}: Style & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={[buttonClass({ variant, size, block }), className].filter(Boolean).join(" ")}
      {...props}
    />
  );
}

export function ButtonLink({
  variant,
  size,
  block,
  className,
  ...props
}: Style & ComponentProps<typeof Link>) {
  return (
    <Link
      className={[buttonClass({ variant, size, block }), className].filter(Boolean).join(" ")}
      {...props}
    />
  );
}
