import { NotFoundError } from "@/application/errors";
import { FREE_SLOT_DAYS, publicFreeSlots } from "@/application/free-slots";
import { count, NOUN } from "@/domain/text/plural";
import { linkDeps } from "@/server/deps";
import { ChannelButton } from "@/ui/ChannelButton";
import { List, Logo, Note } from "@/ui/primitives";

export default async function FreeSlotsPage({ params }: PageProps<"/slobodni/[slug]">) {
  const { slug } = await params;
  const deps = await linkDeps();
  const page = await publicFreeSlots(deps, slug).catch((error: unknown) => {
    if (error instanceof NotFoundError) return null;
    throw error;
  });
  if (!page) {
    return (
      <>
        <Logo />
        <h1 className="lu-display">Strana nije pronađena</h1>
        <p className="lu-muted">
          Ovaj balon trenutno ne objavljuje slobodne termine. Proverite link ili se javite balonu.
        </p>
      </>
    );
  }
  return (
    <>
      <Logo />
      <p className="lu-eyebrow">
        {page.venueName}
        {page.city && ` · ${page.city}`}
      </p>
      <h1 className="lu-display">Slobodni termini</h1>
      <p className="lu-muted">
        Termini u narednih {FREE_SLOT_DAYS} dana koje ne koristi liga. Izaberite termin i pišite
        balonu na {page.channelLabel}.
      </p>
      {page.days.length === 0 ? (
        <p className="lu-card lu-muted">
          Trenutno nema slobodnih termina. Pogledajte ponovo za par dana.
        </p>
      ) : (
        page.days.map((day) => (
          <section key={day.date} className="lu-card" aria-labelledby={`dan-${day.date}`}>
            <h2 id={`dan-${day.date}`} className="lu-section-title">
              {day.label}
            </h2>
            <List label={`Slobodni termini: ${day.label}`}>
              {day.times.map((slot) => (
                <li key={slot.time} className="rf-item lu-slot">
                  <div>
                    <div className="rf-item__title lu-score">{slot.time}</div>
                    <div className="rf-item__meta">{count(slot.courts, NOUN.freeCourt)}</div>
                  </div>
                  <ChannelButton
                    delivery={slot.delivery}
                    label={`Piši na ${page.channelLabel}`}
                    variant="secondary"
                  />
                </li>
              ))}
            </List>
          </section>
        ))
      )}
      <Note>
        Dugme kopira poruku sa danom i satom i otvara {page.channelLabel} chat balona; nalepite
        poruku i pošaljite. Termin je vaš kada ga balon potvrdi.
      </Note>
    </>
  );
}
