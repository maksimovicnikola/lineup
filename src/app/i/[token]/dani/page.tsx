import { playerProfile } from "@/application/players";
import { withLink } from "@/app/_shared/link";
import { PhoneForm } from "@/ui/PhoneForm";
import { BackLink } from "@/ui/primitives";
import { WeekdayChips } from "@/ui/WeekdayChips";
import { updateDaysAction } from "../actions";

export default async function DaysPage({ params }: PageProps<"/i/[token]/dani">) {
  const { token } = await params;
  return withLink(async (deps) => {
    const { player, venueWeekdays } = await playerProfile(deps, token);
    return (
      <>
        <BackLink href={`/i/${token}`} />
        <h1 className="lu-display">Kada možete?</h1>
        <p className="lu-muted">Kapiteni vas vide samo za dane koje označite.</p>
        <PhoneForm action={updateDaysAction.bind(null, token)} submitLabel="Sačuvaj">
          <fieldset className="lu-fieldset">
            <legend className="lu-sr-only">Dani</legend>
            <WeekdayChips days={venueWeekdays} checked={player.weekdays} />
          </fieldset>
        </PhoneForm>
      </>
    );
  });
}
