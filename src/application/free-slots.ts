import { holdsSlot, matchStart } from "@/domain/matches/match";
import { slotInquiryMessage } from "@/domain/messaging/messages";
import { dateSlots, sameSlot, type SlotRef } from "@/domain/scheduling/slots";
import { formatPhone, normalizePhone } from "@/domain/teams/phone";
import { addDays, formatDateLong, type IsoDate, type LocalTime } from "@/domain/time/calendar";
import { AppError, NotFoundError } from "./errors";
import { courtName, loadVenue, nameMap, today } from "./lookups";
import type { Deps, PreparedDelivery, SlotRental, Venue } from "./ports";

/** Today and the six days after it. */
export const FREE_SLOT_DAYS = 7;

export const RENTAL_NOTE_MAX = 80;

const publicPath = (venue: Venue) => `/slobodni/${venue.slug}`;

/** The coming days with every slot that has not started yet, and what holds each of them. */
async function upcoming(deps: Deps, venue: Venue) {
  const from = today(deps);
  const to = addDays(from, FREE_SLOT_DAYS - 1);
  const [courts, matches, rentals, leagues] = await Promise.all([
    deps.repos.courts.list(venue.id),
    deps.repos.matches.list(venue.id, { from, to }),
    deps.repos.rentals.list(venue.id, { from, to }),
    deps.repos.leagues.list(venue.id),
  ]);
  const now = deps.clock.now().getTime();
  const courtIds = courts.map((court) => court.id);
  const leagueNames = nameMap(leagues);
  const held = matches.filter((match) => holdsSlot(match.status));
  const leagueOf = (slot: SlotRef) => {
    const match = held.find((candidate) => candidate.slot && sameSlot(candidate.slot, slot));
    return match ? (leagueNames.get(match.leagueId) ?? "Liga") : null;
  };
  const rentalOf = (slot: SlotRef): SlotRental | null =>
    rentals.find((rental) => sameSlot(rental, slot)) ?? null;
  const days = Array.from({ length: FREE_SLOT_DAYS }, (_, index) => addDays(from, index)).map(
    (date) => ({
      date,
      label: formatDateLong(date),
      slots: dateSlots(date, venue.settings, courtIds).filter(
        (slot) => matchStart(slot).getTime() > now,
      ),
    }),
  );
  return { courts, days, leagueOf, rentalOf };
}

export type SlotCell =
  | { kind: "free"; slot: SlotRef; courtName: string }
  | { kind: "rented"; slot: SlotRef; courtName: string; rentalId: string; note: string }
  | { kind: "league"; slot: SlotRef; courtName: string; leagueName: string };

export type SlotDay = { date: IsoDate; label: string; cells: SlotCell[] };

/** The manager's view: every coming slot, free, rented or held by a league match. */
export async function slotsPage(deps: Deps, venueId: string) {
  const venue = await loadVenue(deps, venueId);
  const { courts, days, leagueOf, rentalOf } = await upcoming(deps, venue);
  const cellOf = (slot: SlotRef): SlotCell => {
    const name = courtName(courts, slot);
    const leagueName = leagueOf(slot);
    if (leagueName) return { kind: "league", slot, courtName: name, leagueName };
    const rental = rentalOf(slot);
    if (rental) {
      return { kind: "rented", slot, courtName: name, rentalId: rental.id, note: rental.note };
    }
    return { kind: "free", slot, courtName: name };
  };
  const slotDays: SlotDay[] = days
    .filter((day) => day.slots.length > 0)
    .map((day) => ({ date: day.date, label: day.label, cells: day.slots.map(cellOf) }));
  return {
    venueName: venue.name,
    publicSlots: venue.publicSlots,
    contactPhone: venue.contactPhone ? formatPhone(venue.contactPhone) : "",
    publicUrl: `${deps.baseUrl}${publicPath(venue)}`,
    publicPath: publicPath(venue),
    setupCompleted: venue.setupCompleted,
    channelLabel: deps.channel.label,
    freeCount: slotDays.flatMap((day) => day.cells).filter((cell) => cell.kind === "free").length,
    days: slotDays,
  };
}

export type PublicSlotTime = { time: LocalTime; courts: number; delivery: PreparedDelivery };
export type PublicSlotDay = { date: IsoDate; label: string; times: PublicSlotTime[] };

/** The public page: free slots by day and hour, each with a message to the venue's Viber. */
export async function publicFreeSlots(deps: Deps, slug: string) {
  const venue = await deps.repos.venues.bySlug(slug);
  if (!venue?.setupCompleted || !venue.publicSlots || !venue.contactPhone) {
    throw new NotFoundError("Ovaj balon ne objavljuje slobodne termine.");
  }
  const recipient = { name: venue.name, phone: venue.contactPhone };
  const { days, leagueOf, rentalOf } = await upcoming(deps, venue);
  const publicDays: PublicSlotDay[] = days
    .map((day) => {
      const free = day.slots.filter((slot) => !leagueOf(slot) && !rentalOf(slot));
      const times = [...new Set(free.map((slot) => slot.time))].map((time) => ({
        time,
        courts: free.filter((slot) => slot.time === time).length,
        delivery: deps.channel.prepare(
          slotInquiryMessage({ recipient, slot: { date: day.date, time } }),
        ),
      }));
      return { date: day.date, label: day.label, times };
    })
    .filter((day) => day.times.length > 0);
  return {
    venueName: venue.name,
    city: venue.city,
    channelLabel: deps.channel.label,
    days: publicDays,
  };
}

/** The manager agreed on a slot with someone outside the leagues; no league match can take it. */
export async function rentSlot(
  deps: Deps,
  venueId: string,
  input: { slot: SlotRef; note: string },
): Promise<SlotRental> {
  const note = input.note.trim().replace(/\s+/g, " ");
  if (note.length > RENTAL_NOTE_MAX) {
    throw new AppError(`Napomena može imati najviše ${RENTAL_NOTE_MAX} znakova.`);
  }
  const [venue, courts, matches] = await Promise.all([
    loadVenue(deps, venueId),
    deps.repos.courts.list(venueId),
    deps.repos.matches.list(venueId, { from: input.slot.date, to: input.slot.date }),
  ]);
  const slots = dateSlots(
    input.slot.date,
    venue.settings,
    courts.map((court) => court.id),
  );
  if (!slots.some((slot) => sameSlot(slot, input.slot))) {
    throw new AppError("Taj termin ne postoji u rasporedu balona.");
  }
  if (matchStart(input.slot).getTime() <= deps.clock.now().getTime()) {
    throw new AppError("Termin je već počeo.");
  }
  const league = matches.some(
    (match) => holdsSlot(match.status) && match.slot && sameSlot(match.slot, input.slot),
  );
  if (league) throw new AppError("U tom terminu je ligaški meč.");
  return deps.repos.rentals.create(venueId, { ...input.slot, note });
}

export async function releaseSlot(deps: Deps, venueId: string, rentalId: string): Promise<void> {
  await deps.repos.rentals.delete(venueId, rentalId);
}

export async function savePublicSlots(
  deps: Deps,
  venueId: string,
  input: { enabled: boolean; phone: string },
): Promise<Venue> {
  const typed = input.phone.trim();
  const phone = typed ? normalizePhone(typed) : null;
  if (typed && !phone) throw new AppError("Upišite Viber broj balona, npr. 064 123 4567.");
  if (input.enabled && !phone) {
    throw new AppError("Za javnu stranu upišite Viber broj na koji vam se ljudi javljaju.");
  }
  return deps.repos.venues.update(venueId, { publicSlots: input.enabled, contactPhone: phone });
}
