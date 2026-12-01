import type { Metadata } from "next";
import {
  FREE_SLOT_DAYS,
  RENTAL_NOTE_MAX,
  slotsPage,
  type SlotCell,
} from "@/application/free-slots";
import { slotId } from "@/domain/scheduling/slots";
import { count, NOUN } from "@/domain/text/plural";
import { requireManager } from "@/server/auth";
import { ActionButton } from "@/ui/ActionButton";
import { buttonClass } from "@/ui/Button";
import { CopyButton } from "@/ui/CopyButton";
import { FormDialog } from "@/ui/FormDialog";
import { List, ListItem, Note, PageHeader, TextField } from "@/ui/primitives";
import { releaseSlotAction, rentSlotAction } from "../_actions/slots";
import { PublicSlotsForm } from "./PublicSlotsForm";

export const metadata: Metadata = { title: "Slobodni termini · LineUp" };

function SlotItem({ cell, day }: { cell: SlotCell; day: string }) {
  const title = `${cell.slot.time} · ${cell.courtName}`;
  if (cell.kind === "league") {
    return <ListItem title={title} meta={`${cell.leagueName} · ligaški meč`} />;
  }
  if (cell.kind === "rented") {
    return (
      <ListItem
        title={title}
        meta={cell.note ? `Iznajmljen · ${cell.note}` : "Iznajmljen"}
        action={
          <ActionButton
            action={releaseSlotAction.bind(null, cell.rentalId)}
            confirm="Termin ponovo postaje slobodan, i na javnoj strani i za ligu. Osloboditi?"
            variant="item-secondary"
          >
            Oslobodi
          </ActionButton>
        }
      />
    );
  }
  const id = slotId(cell.slot);
  return (
    <ListItem
      title={title}
      meta="Slobodan"
      action={
        <FormDialog
          label="Iznajmi"
          title={`${day} u ${cell.slot.time}, ${cell.courtName}`}
          submitLabel="Označi kao iznajmljen"
          variant="item"
          action={rentSlotAction.bind(null, id)}
        >
          <p className="lu-muted">Termin nestaje sa javne strane, a liga ga više ne dobija.</p>
          <TextField
            id={`note-${id}`}
            label="Kome (nije obavezno)"
            name="note"
            maxLength={RENTAL_NOTE_MAX}
            placeholder="npr. Marko, rekreativci"
          />
        </FormDialog>
      }
    />
  );
}

export default async function SlotsPage() {
  const { deps, venueId } = await requireManager();
  const page = await slotsPage(deps, venueId);
  return (
    <>
      <PageHeader
        eyebrow={`${count(page.freeCount, NOUN.freeSlot)} u narednih ${FREE_SLOT_DAYS} dana`}
        title="Slobodni termini"
      />
      <div className="lu-columns lu-columns--aside">
        <div className="lu-stack">
          {page.days.length === 0 ? (
            <p className="lu-card lu-card--muted">
              U narednih {FREE_SLOT_DAYS} dana nema ligaških termina. Dani i sati su u
              Podešavanjima.
            </p>
          ) : (
            page.days.map((day) => (
              <section key={day.date} className="lu-card" aria-labelledby={`dan-${day.date}`}>
                <h2 id={`dan-${day.date}`} className="lu-section-title">
                  {day.label}
                </h2>
                <List label={`Termini: ${day.label}`}>
                  {day.cells.map((cell) => (
                    <SlotItem key={slotId(cell.slot)} cell={cell} day={day.label} />
                  ))}
                </List>
              </section>
            ))
          )}
        </div>
        <aside className="lu-card">
          <h2 className="lu-section-title">Javna strana</h2>
          <p className="lu-muted">
            Strana bez prijave sa slobodnim terminima narednih {FREE_SLOT_DAYS} dana. Ko želi
            termin, piše vam na {page.channelLabel}; kad se dogovorite, označite termin kao
            iznajmljen.
          </p>
          <PublicSlotsForm enabled={page.publicSlots} phone={page.contactPhone} />
          {page.publicSlots && (
            <div className="lu-stack">
              <p className="lu-break">{page.publicUrl}</p>
              <div className="lu-actions">
                <CopyButton value={page.publicUrl} label="Kopiraj link" />
                <a
                  className={buttonClass({ variant: "item-secondary" })}
                  href={page.publicPath}
                  target="_blank"
                  rel="noreferrer"
                >
                  Otvori stranu
                </a>
              </div>
            </div>
          )}
          {!page.setupCompleted && (
            <Note>Javna strana se otvara kada završite postavku balona.</Note>
          )}
        </aside>
      </div>
    </>
  );
}
