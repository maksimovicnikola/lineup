import { unstable_rethrow } from "next/navigation";
import type { ReactNode } from "react";
import { NotFoundError } from "@/application/errors";
import { formatDateLong } from "@/domain/time/calendar";
import type { SlotRef } from "@/domain/scheduling/slots";
import { Logo } from "@/ui/primitives";

export function ExpiredLink({ message }: { message: string }) {
  return (
    <>
      <Logo />
      <h1 className="lu-display">Link ne važi</h1>
      <p className="lu-muted">{message}</p>
    </>
  );
}

/** Renders the screen, or a friendly message when the personal link is old or wrong. */
export async function withLink(render: () => Promise<ReactNode>): Promise<ReactNode> {
  try {
    return await render();
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof NotFoundError) return <ExpiredLink message={error.message} />;
    throw error;
  }
}

export function slotLabel(slot: SlotRef, courtName?: string | null) {
  return `${formatDateLong(slot.date)} · ${slot.time}${courtName ? ` · ${courtName}` : ""}`;
}

export function Loading() {
  return <div className="lu-skeleton" aria-label="Učitavanje" />;
}
