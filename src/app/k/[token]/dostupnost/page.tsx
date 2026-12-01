import { Clock } from "lucide-react";
import { availabilityFor } from "@/application/captain";
import { withLink } from "@/app/_shared/link";
import { onWeekday, weekdayName } from "@/domain/time/calendar";
import { AvailabilityPicker } from "@/ui/AvailabilityPicker";
import { PhoneForm } from "@/ui/PhoneForm";
import { BackLink, Logo, Note } from "@/ui/primitives";
import { saveAvailabilityAction } from "../actions";

export default async function AvailabilityPage({ params }: PageProps<"/k/[token]/dostupnost">) {
  const { token } = await params;
  return withLink(async (deps) => {
    const { team, grid, selected, lock, firstTime } = await availabilityFor(deps, token);
    return (
      <>
        {firstTime ? <Logo /> : <BackLink href={`/k/${token}`} />}
        <h1 className="lu-display">Kada možete da igrate?</h1>
        {firstTime ? (
          <p className="lu-muted">
            {team.captainName}, dobro došli. Prvo označite sve termine u kojima ekipa {team.name}{" "}
            može da igra. Ovo radite jednom, a kasnije menjate kad god zatreba.
          </p>
        ) : (
          <p className="lu-muted">
            Označite sve termine koji odgovaraju ekipi {team.name}. Što više termina, to lakše
            nalazimo meč.
          </p>
        )}
        <PhoneForm
          action={saveAvailabilityAction.bind(null, token, firstTime)}
          submitLabel={firstTime ? "Sačuvaj i nastavi" : "Sačuvaj"}
        >
          <AvailabilityPicker
            grid={grid.map((day) => ({ ...day, label: weekdayName(day.weekday) }))}
            selected={selected}
          />
          <Note icon={Clock}>
            Promene važe od sledećeg kola. Dostupnost se zaključava {onWeekday(lock.weekday)} u{" "}
            {lock.time}.
          </Note>
        </PhoneForm>
      </>
    );
  });
}
