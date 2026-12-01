"use client";

import { INITIAL_FORM_STATE } from "@/ui/action-result";
import { Button } from "@/ui/Button";
import { FormError, TextField } from "@/ui/primitives";
import { useFormAction } from "@/ui/use-form-action";
import { savePublicSlotsAction } from "../_actions/slots";

export function PublicSlotsForm({ enabled, phone }: { enabled: boolean; phone: string }) {
  const [state, onSubmit, pending] = useFormAction(savePublicSlotsAction, INITIAL_FORM_STATE);
  return (
    <form onSubmit={onSubmit} className="lu-stack">
      <label className="lu-check">
        <input type="checkbox" name="publicSlots" defaultChecked={enabled} />
        Prikaži slobodne termine na javnoj strani
      </label>
      <TextField
        label="Viber broj balona"
        name="contactPhone"
        type="tel"
        inputMode="tel"
        defaultValue={phone}
        help="Na ovaj broj vam pišu oni koji žele termin."
      />
      <FormError error={state.error} />
      {state.done && state.message && (
        <p role="status" className="lu-toast">
          {state.message}
        </p>
      )}
      <div>
        <Button type="submit" variant="strong" disabled={pending}>
          Sačuvaj
        </Button>
      </div>
    </form>
  );
}
