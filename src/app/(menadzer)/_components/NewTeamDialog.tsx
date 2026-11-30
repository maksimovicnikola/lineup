import type { ButtonVariant } from "@/ui/Button";
import { FormDialog } from "@/ui/FormDialog";
import { SelectField, TextField } from "@/ui/primitives";
import { addTeamAction } from "../_actions/teams";

export function NewTeamDialog({
  leagues,
  leagueName,
  label = "Dodaj ekipu",
  variant,
}: {
  leagues: readonly { id: string; name: string }[];
  leagueName?: string;
  label?: string;
  variant?: ButtonVariant;
}) {
  return (
    <FormDialog
      label={label}
      title="Nova ekipa"
      submitLabel="Dodaj ekipu"
      variant={variant}
      action={addTeamAction}
    >
      <TextField label="Naziv ekipe" name="team" required />
      <SelectField label="Liga" name="league" defaultValue={leagueName} required>
        {leagues.map((league) => (
          <option key={league.id} value={league.name}>
            {league.name}
          </option>
        ))}
      </SelectField>
      <TextField label="Kapiten" name="captain" autoComplete="off" required />
      <TextField
        label="Telefon kapitena"
        name="phone"
        type="tel"
        inputMode="tel"
        placeholder="064 123 4567"
        required
      />
    </FormDialog>
  );
}
