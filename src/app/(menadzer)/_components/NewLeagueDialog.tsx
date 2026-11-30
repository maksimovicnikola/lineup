import { legsLabel, type Legs } from "@/domain/scheduling/season";
import type { IsoDate } from "@/domain/time/calendar";
import type { ButtonVariant } from "@/ui/Button";
import { FormDialog } from "@/ui/FormDialog";
import { SelectField, TextField } from "@/ui/primitives";
import { createLeagueAction } from "../_actions/leagues";

const LEGS: readonly Legs[] = [1, 2];

export function NewLeagueDialog({
  start,
  name,
  variant,
}: {
  /** The Monday the first round starts, suggested to the manager. */
  start: IsoDate;
  name?: string;
  variant?: ButtonVariant;
}) {
  return (
    <FormDialog
      label="Nova liga"
      title="Nova liga"
      submitLabel="Napravi ligu"
      variant={variant}
      action={createLeagueAction}
    >
      <TextField label="Naziv lige" name="name" placeholder="Liga E" defaultValue={name} required />
      <SelectField label="Broj krugova" name="legs" defaultValue="1">
        {LEGS.map((legs) => (
          <option key={legs} value={legs}>
            {legsLabel(legs)}
          </option>
        ))}
      </SelectField>
      <TextField
        label="Prvo kolo počinje"
        name="startDate"
        type="date"
        defaultValue={start}
        help="Ponedeljak nedelje prvog kola."
        required
      />
    </FormDialog>
  );
}
