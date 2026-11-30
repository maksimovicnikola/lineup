import type { ReactNode } from "react";

/** One narrow column, for captains, free players and the manager sign-in. */
export function PhoneScreen({
  theme = "dark",
  children,
}: {
  theme?: "dark" | "light";
  children: ReactNode;
}) {
  return (
    <main className="lu-phone" data-theme={theme}>
      <div className="lu-phone__inner">{children}</div>
    </main>
  );
}
