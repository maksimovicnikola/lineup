import type { SlotSettings } from "@/domain/scheduling/slots";
import { validateCourtNames } from "@/domain/venue/courts";
import { validateSettings, type VenueSettings } from "@/domain/venue/venue-settings";
import { AppError } from "./errors";
import { loadVenue } from "./lookups";
import type { Deps } from "./ports";

export async function venueName(deps: Deps, venueId: string): Promise<string> {
  return (await loadVenue(deps, venueId)).name;
}

export async function settingsPage(deps: Deps, venueId: string) {
  const [venue, courts] = await Promise.all([
    loadVenue(deps, venueId),
    deps.repos.courts.list(venueId),
  ]);
  return {
    venueName: venue.name,
    courts: courts.map((court) => court.name),
    settings: venue.settings,
    channelLabel: deps.channel.label,
  };
}

export async function saveVenueBasics(
  deps: Deps,
  venueId: string,
  input: { name: string; city: string },
) {
  const name = input.name.trim();
  if (!name) throw new AppError("Unesite naziv balona.");
  if (name.length > 80) throw new AppError("Naziv balona može imati najviše 80 znakova.");
  return deps.repos.venues.update(venueId, { name, city: input.city.trim() });
}

function courtNames(names: readonly string[]): string[] {
  const result = validateCourtNames(names);
  if (!result.ok) throw new AppError(result.error);
  return result.value;
}

function checkSettings(settings: VenueSettings) {
  const [error] = validateSettings(settings);
  if (error) throw new AppError(error);
}

export async function saveCourts(deps: Deps, venueId: string, names: readonly string[]) {
  return deps.repos.courts.replace(venueId, courtNames(names));
}

export async function saveSlotSettings(deps: Deps, venueId: string, slots: SlotSettings) {
  const venue = await loadVenue(deps, venueId);
  const settings: VenueSettings = { ...venue.settings, ...slots };
  checkSettings(settings);
  return deps.repos.venues.update(venueId, {
    settings,
    settingsSavedAt: deps.clock.now().toISOString(),
  });
}

export async function saveSettings(
  deps: Deps,
  venueId: string,
  input: { courts: readonly string[]; settings: VenueSettings },
) {
  const courts = courtNames(input.courts);
  checkSettings(input.settings);
  await deps.repos.courts.replace(venueId, courts);
  return deps.repos.venues.update(venueId, {
    settings: input.settings,
    settingsSavedAt: deps.clock.now().toISOString(),
  });
}
