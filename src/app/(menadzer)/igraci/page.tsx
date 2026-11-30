import type { Metadata } from "next";
import { listPlayers } from "@/application/players";
import { POSITION_LABEL, POSITIONS } from "@/domain/players/free-player";
import { requireManager } from "@/server/auth";
import { ActionButton } from "@/ui/ActionButton";
import { buttonClass } from "@/ui/Button";
import { ChannelButton } from "@/ui/ChannelButton";
import { CopyButton } from "@/ui/CopyButton";
import { FormDialog } from "@/ui/FormDialog";
import { PageHeader, SelectField, TextField } from "@/ui/primitives";
import { WeekdayChips } from "@/ui/WeekdayChips";
import { addPlayerAction, hideCommentAction } from "../_actions/players";

export const metadata: Metadata = { title: "Slobodni igrači · LineUp" };

export default async function PlayersPage() {
  const { deps, venueId } = await requireManager();
  const players = await listPlayers(deps, venueId);

  return (
    <>
      <PageHeader
        eyebrow={players.summary}
        title="Slobodni igrači"
        actions={
          <FormDialog
            label="Dodaj igrača"
            title="Novi slobodan igrač"
            submitLabel="Dodaj igrača"
            variant="strong"
            action={addPlayerAction}
          >
            <TextField
              label="Ime i prvo slovo prezimena"
              name="name"
              placeholder="Marko J."
              required
            />
            <TextField label="Telefon" name="phone" type="tel" inputMode="tel" required />
            <SelectField label="Pozicija" name="position" defaultValue={POSITIONS[0]}>
              {POSITIONS.map((position) => (
                <option key={position} value={position}>
                  {POSITION_LABEL[position]}
                </option>
              ))}
            </SelectField>
            <fieldset className="lu-fieldset">
              <legend>Može da igra</legend>
              <WeekdayChips days={players.venueWeekdays} checked={players.venueWeekdays} compact />
            </fieldset>
            <label className="lu-check">
              <input type="checkbox" name="consent" required />
              Igrač je pristao da kapiteni vide njegovo ime i broj telefona.
            </label>
          </FormDialog>
        }
      />
      <div className="lu-columns lu-columns--aside">
        {players.rows.length === 0 ? (
          <p className="lu-card lu-card--muted">
            Još nema prijavljenih igrača. Okačite QR kod u balonu ili pošaljite link za prijavu.
          </p>
        ) : (
          <div className="lu-table-wrap">
            <table className="lu-table lu-table--stack">
              <thead>
                <tr>
                  <th scope="col">Igrač</th>
                  <th scope="col">Pozicija</th>
                  <th scope="col">Može</th>
                  <th scope="col">Ocena</th>
                  <th scope="col">Poslednji komentar</th>
                  <th scope="col">
                    <span className="lu-sr-only">Akcije</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {players.rows.map((player) => (
                  <tr key={player.id}>
                    <td className="lu-strong lu-nowrap">
                      {player.name}
                      <div className="lu-muted">{player.phone}</div>
                    </td>
                    <td className="lu-nowrap" data-label="Pozicija">
                      {player.positionLabel}
                    </td>
                    <td data-label="Može">{player.daysLabel}</td>
                    <td className="lu-strong lu-nowrap" data-label="Ocena">
                      {player.ratingLabel}
                    </td>
                    <td className="lu-muted" data-label="Poslednji komentar">
                      {player.lastComment
                        ? `„${player.lastComment.comment}“ – kapiten ekipe ${player.lastComment.teamName}`
                        : "Još bez komentara"}
                    </td>
                    <td>
                      <span className="lu-row lu-row--end">
                        <ChannelButton
                          delivery={player.delivery}
                          label={`Piši na ${players.channelLabel}`}
                          variant="item"
                        />
                        {player.lastComment && (
                          <ActionButton
                            action={hideCommentAction.bind(null, player.lastComment.id)}
                            confirm="Sakriti komentar? Ocena ostaje u proseku."
                            variant="item-secondary"
                          >
                            Sakrij komentar
                          </ActionButton>
                        )}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <aside className="lu-card">
          <h2 className="lu-section-title">Link za prijavu</h2>
          <div className="lu-qr">
            {/* Generated per venue behind the manager session, so next/image optimization does not apply. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/igraci/qr"
              alt="QR kod za prijavu slobodnih igrača"
              width={160}
              height={160}
            />
          </div>
          <p className="lu-muted">
            Odštampajte QR kod i okačite ga u balonu. Igrači se prijavljuju sami, sa saglasnošću za
            deljenje broja.
          </p>
          <div className="lu-actions">
            <CopyButton value={players.signupLink} label="Kopiraj link" />
            <a className={buttonClass({ variant: "item-secondary" })} href="/igraci/qr" download>
              Preuzmi QR
            </a>
          </div>
        </aside>
      </div>
    </>
  );
}
