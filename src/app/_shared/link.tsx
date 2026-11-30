import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import type { ReactNode } from "react";
import { NotFoundError } from "@/application/errors";
import type { Deps } from "@/application/ports";
import type { SlotRef } from "@/domain/scheduling/slots";
import { formatDateLong } from "@/domain/time/calendar";
import { linkDeps } from "@/server/deps";
import { Logo } from "@/ui/primitives";

/** The token in the address is the key: keep these pages out of search and referrers. */
export const PERSONAL_LINK_METADATA = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
} satisfies Metadata;

function ExpiredLink({ message }: { message: string }) {
  return (
    <>
      <Logo />
      <h1 className="lu-display">Link ne važi</h1>
      <p className="lu-muted">{message}</p>
    </>
  );
}

/** Renders the screen, or a friendly message when the personal link is old or wrong. */
export async function withLink(render: (deps: Deps) => Promise<ReactNode>): Promise<ReactNode> {
  const deps = await linkDeps();
  try {
    return await render(deps);
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof NotFoundError) return <ExpiredLink message={error.message} />;
    throw error;
  }
}

export function slotLabel(slot: SlotRef, courtName?: string | null) {
  return `${formatDateLong(slot.date)} · ${slot.time}${courtName ? ` · ${courtName}` : ""}`;
}
