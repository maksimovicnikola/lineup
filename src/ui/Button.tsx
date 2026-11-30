import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";

export type ButtonVariant = "primary" | "strong" | "secondary";

type Style = { variant?: ButtonVariant; size?: "m" | "l"; block?: boolean };

export function buttonClass({ variant = "secondary", size = "m", block }: Style): string {
  return ["rf-btn", `rf-btn--${variant}`, size === "l" && "rf-btn--l", block && "rf-btn--block"]
    .filter(Boolean)
    .join(" ");
}

/** Reflektor Button: primary (accent, one per screen), strong, secondary (outline). */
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
