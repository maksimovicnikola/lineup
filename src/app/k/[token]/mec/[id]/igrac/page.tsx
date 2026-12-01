import Link from "next/link";
import { freePlayersFor } from "@/application/captain";
import { withLink } from "@/app/_shared/link";
import { searchParam } from "@/app/_shared/params";
import { formatAverage, POSITION_LABEL, type WantedPosition } from "@/domain/players/free-player";
import { count, NOUN } from "@/domain/text/plural";
import { formatDateLong, onWeekday, isoWeekday } from "@/domain/time/calendar";
import { ChannelButton } from "@/ui/ChannelButton";
import { PhoneForm } from "@/ui/PhoneForm";
import { Avatar, BackLink, SelectField } from "@/ui/primitives";
import { markFoundAction, recordContactAction } from "../../../actions";

/** The position a captain can ask for, with its value in the address. */
const WANTED: { value: WantedPosition; param: string }[] = [
  { value: "goalkeeper", param: "golman" },
  { value: "field", param: "polje" },
];

export default async function FreePlayersPage({
  params,
  searchParams,
}: PageProps<"/k/[token]/mec/[id]/igrac">) {
  const [{ token, id }, query] = await Promise.all([params, searchParams]);
  const wanted = searchParam(query, "pozicija");
  const position = WANTED.find((item) => item.param === wanted) ?? WANTED[0]!;
  return withLink(async (deps) => {
    const { match, players } = await freePlayersFor(deps, token, id, position.value);
    const when = match.slot
      ? `${onWeekday(isoWeekday(match.slot.date))}, ${formatDateLong(match.slot.date).split(", ")[1]} u ${match.slot.time}`
      : "";
    return (
      <>
        <BackLink href={`/k/${token}`} />
        <h1 className="lu-display">Fali vam igrač</h1>
        <p className="lu-muted">Slobodni igrači koji mogu {when}.</p>
        <nav className="lu-segment" aria-label="Pozicija">
          {WANTED.map((item) => (
            <Link
              key={item.param}
              href={`?pozicija=${item.param}`}
              aria-current={item.param === position.param ? "page" : undefined}
              replace
            >
              {POSITION_LABEL[item.value]}
            </Link>
          ))}
        </nav>
        {players.length === 0 ? (
          <p className="lu-card lu-muted">
            Trenutno nema slobodnih igrača za ovu poziciju i dan. Javite se menadžeru balona.
          </p>
        ) : (
          <ul className="lu-stack lu-list" aria-label="Slobodni igrači">
            {players.map((player, index) => (
              <li key={player.id} className="lu-card">
                <div className="lu-spread">
                  <span className="lu-row">
                    <Avatar name={player.name} accent={index === 0} />
                    <span>
                      <strong>{player.name}</strong>
                      <span className="lu-muted lu-block">
                        {POSITION_LABEL[position.value]} · {count(player.count, NOUN.rating)}
                      </span>
                    </span>
                  </span>
                  <span className="lu-score">{formatAverage(player.average)}</span>
                </div>
                {player.lastComment?.comment && (
                  <p className="lu-muted">
                    „{player.lastComment.comment}“ – kapiten ekipe {player.lastComment.teamName}
                  </p>
                )}
                <ChannelButton
                  delivery={player.delivery}
                  onSent={recordContactAction.bind(null, token, id, player.id, position.value)}
                  label={`Piši na ${player.delivery.channelLabel}`}
                  variant={index === 0 ? "primary" : "secondary"}
                  size="l"
                  block
                />
              </li>
            ))}
          </ul>
        )}
        {players.length > 0 && (
          <PhoneForm
            action={markFoundAction.bind(null, token, id)}
            submitLabel="Našli smo igrača"
            variant="secondary"
          >
            <SelectField label="Ko dolazi?" name="playerId" defaultValue="">
              <option value="" disabled>
                Izaberite igrača
              </option>
              {players.map((player) => (
                <option key={player.id} value={player.id}>
                  {player.name}
                </option>
              ))}
            </SelectField>
          </PhoneForm>
        )}
      </>
    );
  });
}
