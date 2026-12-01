"use server";

import { releaseSlot, rentSlot, savePublicSlots } from "@/application/free-slots";
import { parseSlotId } from "@/domain/scheduling/slots";
import { asManager, toFormState } from "@/server/action";
import { text } from "@/server/form";
import type { FormState } from "@/ui/action-result";

export async function rentSlotAction(
  slotId: string,
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const slot = parseSlotId(slotId);
  if (!slot) return { error: "Termin nije pronađen." };
  const result = await asManager(({ deps, venueId }) =>
    rentSlot(deps, venueId, { slot, note: text(form, "note") }),
  );
  return toFormState(result, () => "Termin je iznajmljen.");
}

export async function releaseSlotAction(rentalId: string) {
  return asManager(({ deps, venueId }) => releaseSlot(deps, venueId, rentalId));
}

export async function savePublicSlotsAction(_: FormState, form: FormData): Promise<FormState> {
  const result = await asManager(({ deps, venueId }) =>
    savePublicSlots(deps, venueId, {
      enabled: text(form, "publicSlots") === "on",
      phone: text(form, "contactPhone"),
    }),
  );
  return toFormState(result, (venue) =>
    venue.publicSlots ? "Javna strana je uključena." : "Javna strana je isključena.",
  );
}
