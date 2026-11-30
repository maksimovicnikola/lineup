import { Clock } from "lucide-react";
import { Suspense } from "react";
import { availabilityFor } from "@/application/captain";
import { onWeekday, weekdayName } from "@/domain/time/calendar";
import { linkDeps } from "@/server/deps";
import { AvailabilityPicker } from "@/ui/AvailabilityPicker";
import { PhoneForm } from "@/ui/PhoneForm";
import { BackLink } from "@/ui/primitives";
import { saveAvailabilityAction } from "../actions";
import { Loading, withLink } from "@/app/_shared/link";

async function Availability({ params }: { params: PageProps<"/k/[token]/dostupnost">["params"] }) {
  const { token } = await params;
  const deps = await linkDeps();
  return withLink(async () => {
    const { team, grid, selected, lock } = await availabilityFor(deps, token);
    return (
      <>
        <BackLink href={`/k/${token}`} />
        <h1 className="lu-display">Kada možete da igrate?</h1>
        <p className="lu-muted">
          Označite sve termine koji odgovaraju ekipi {team.name}. Što više termina, to lakše
          nalazimo meč.
        </p>
        <PhoneForm action={saveAvailabilityAction.bind(null, token)} submitLabel="Sačuvaj">
          <AvailabilityPicker
            grid={grid.map((day) => ({ ...day, label: weekdayName(day.weekday) }))}
            selected={selected}
          />
          <p className="lu-note">
            <Clock size={18} aria-hidden />
            <span>
              Promene važe od sledećeg kola. Dostupnost se zaključava {onWeekday(lock.weekday)} u{" "}
              {lock.time}.
            </span>
          </p>
        </PhoneForm>
      </>
    );
  });
}

export default function AvailabilityPage(props: PageProps<"/k/[token]/dostupnost">) {
  return (
    <Suspense fallback={<Loading />}>
      <Availability params={props.params} />
    </Suspense>
  );
}
