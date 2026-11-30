import { Suspense } from "react";
import { playerProfile } from "@/application/players";
import { weekdayName } from "@/domain/time/calendar";
import { linkDeps } from "@/server/deps";
import { PhoneForm } from "@/ui/PhoneForm";
import { BackLink } from "@/ui/primitives";
import { Loading, withLink } from "@/app/_shared/link";
import { updateDaysAction } from "../actions";

async function Days({ params }: { params: PageProps<"/i/[token]/dani">["params"] }) {
  const { token } = await params;
  const deps = await linkDeps();
  return withLink(async () => {
    const { player, venueWeekdays } = await playerProfile(deps, token);
    return (
      <>
        <BackLink href={`/i/${token}`} />
        <h1 className="lu-display">Kada možete?</h1>
        <p className="lu-muted">Kapiteni vas vide samo za dane koje označite.</p>
        <PhoneForm action={updateDaysAction.bind(null, token)} submitLabel="Sačuvaj">
          <fieldset className="lu-fieldset">
            <legend className="lu-sr-only">Dani</legend>
            <div className="lu-chips lu-chips--wrap">
              {venueWeekdays.map((day) => (
                <label key={day} className="lu-chip lu-chip--strong">
                  <input
                    type="checkbox"
                    name="weekday"
                    value={day}
                    defaultChecked={player.weekdays.includes(day)}
                  />
                  {weekdayName(day)}
                </label>
              ))}
            </div>
          </fieldset>
        </PhoneForm>
      </>
    );
  });
}

export default function DaysPage(props: PageProps<"/i/[token]/dani">) {
  return (
    <Suspense fallback={<Loading />}>
      <Days params={props.params} />
    </Suspense>
  );
}
