import type { Metadata } from "next";
import { Suspense } from "react";
import { listPlayers } from "@/application/players";
import { weekdayShort } from "@/domain/time/calendar";
import { requireManager } from "@/server/deps";
import { ActionButton } from "@/ui/ActionButton";
import { ChannelButton } from "@/ui/ChannelButton";
import { CopyButton } from "@/ui/CopyButton";
import { FormDialog } from "@/ui/FormDialog";
import { PageHeader, SelectField, TextField } from "@/ui/primitives";
import { addPlayerAction, hideCommentAction } from "../actions";

export const metadata: Metadata = { title: "Slobodni igrači · LineUp" };

async function Players() {
  const { deps, venueId } = await requireManager();
  const [players, venue] = await Promise.all([
    listPlayers(deps, venueId),
    deps.repos.venues.get(venueId),
  ]);
  const weekdays = venue?.settings.weekdays ?? [];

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
            <SelectField label="Pozicija" name="position" defaultValue="goalkeeper">
              <option value="goalkeeper">Golman</option>
              <option value="field">Igrač u polju</option>
              <option value="both">Golman i polje</option>
            </SelectField>
            <fieldset className="lu-fieldset">
              <legend>Može da igra</legend>
              <div className="lu-chips lu-chips--wrap">
                {weekdays.map((day) => (
                  <label key={day} className="lu-chip">
                    <input type="checkbox" name="weekday" value={day} defaultChecked />
                    {weekdayShort(day)}
                  </label>
                ))}
              </div>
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
            <table className="lu-table">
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
                    <td className="lu-nowrap">{player.positionLabel}</td>
                    <td>{player.daysLabel}</td>
                    <td className="lu-strong lu-nowrap">{player.ratingLabel}</td>
                    <td className="lu-muted">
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
            <a className="rf-btn rf-btn--secondary" href="/igraci/qr" download>
              Preuzmi QR
            </a>
          </div>
        </aside>
      </div>
    </>
  );
}

export default function PlayersPage() {
  return (
    <Suspense fallback={<div className="lu-skeleton" aria-label="Učitavanje igrača" />}>
      <Players />
    </Suspense>
  );
}
