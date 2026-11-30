import { Clock } from "lucide-react";
import { Suspense } from "react";
import { alternativesFor } from "@/application/captain";
import { formatDateLong } from "@/domain/time/calendar";
import { linkDeps } from "@/server/deps";
import { PhoneForm } from "@/ui/PhoneForm";
import { BackLink, TextField } from "@/ui/primitives";
import { cancelLateAction, proposeAction } from "../../../actions";
import { Loading, withLink } from "@/app/_shared/link";

type Params = PageProps<"/k/[token]/mec/[id]/termin">["params"];

async function NewSlot({ params }: { params: Params }) {
  const { token, id } = await params;
  const deps = await linkDeps();
  return withLink(async () => {
    const { match, policy, freeHours, slots } = await alternativesFor(deps, token, id);
    const current = match.slot
      ? `${formatDateLong(match.slot.date).toLowerCase()} u ${match.slot.time}`
      : "";
    const context = (
      <p className="lu-muted">
        {match.teamName} – {match.opponentName}
        {current && ` · ${current}`}
      </p>
    );

    if (policy === "closed") {
      return (
        <>
          <BackLink href={`/k/${token}`} />
          {context}
          <h1 className="lu-display">Termin se više ne menja</h1>
          <p className="lu-muted">
            Meč je počeo ili je već odigran. Za dogovor se javite menadžeru.
          </p>
        </>
      );
    }

    if (policy === "late") {
      return (
        <>
          <BackLink href={`/k/${token}`} />
          {context}
          <h1 className="lu-display">Otkazivanje meča</h1>
          <p className="lu-muted">
            Do meča je manje od {freeHours} h. Ako otkažete, depozit ekipe se zadržava, a menadžer
            pokušava da popuni termin.
          </p>
          <PhoneForm
            action={cancelLateAction.bind(null, token, id)}
            submitLabel="Otkaži meč"
            variant="secondary"
          >
            <TextField
              label="Poslednje tri cifre vašeg telefona"
              name="digits"
              inputMode="numeric"
              pattern="[0-9]{3}"
              maxLength={3}
              autoComplete="off"
              help="Potvrda da meč otkazuje kapiten."
              required
            />
          </PhoneForm>
        </>
      );
    }

    return (
      <>
        <BackLink href={`/k/${token}`} />
        {context}
        <h1 className="lu-display">Izaberite novi termin</h1>
        <p className="lu-muted">
          Prikazani su samo termini u kojima i ekipa {match.opponentName} može da igra.
        </p>
        <PhoneForm action={proposeAction.bind(null, token, id)} submitLabel="Pošalji predlog">
          <fieldset className="lu-fieldset">
            <legend className="lu-sr-only">Novi termin</legend>
            {slots.map((slot, index) => (
              <label key={`${slot.date}|${slot.time}|${slot.courtId}`} className="lu-option">
                <input
                  type="radio"
                  name="slot"
                  value={`${slot.date}|${slot.time}|${slot.courtId}`}
                  defaultChecked={index === 0}
                />
                <span className="lu-stack lu-stack--tight">
                  <strong>
                    {formatDateLong(slot.date)} · {slot.time}
                  </strong>
                  <span className="lu-muted">{slot.courtName}</span>
                </span>
              </label>
            ))}
            <label className="lu-option lu-option--dashed">
              <input type="radio" name="slot" value="none" defaultChecked={slots.length === 0} />
              <span className="lu-stack lu-stack--tight">
                <strong>Nijedan ne odgovara</strong>
                <span className="lu-muted">Menadžer odlučuje šta dalje</span>
              </span>
            </label>
          </fieldset>
          <p className="lu-note">
            <Clock size={18} aria-hidden />
            <span>
              Do meča je više od {freeHours} h, pa je promena bez troška. Menadžer javlja ekipi{" "}
              {match.opponentName} novi predlog.
            </span>
          </p>
        </PhoneForm>
      </>
    );
  });
}

export default function NewSlotPage(props: PageProps<"/k/[token]/mec/[id]/termin">) {
  return (
    <Suspense fallback={<Loading />}>
      <NewSlot params={props.params} />
    </Suspense>
  );
}
