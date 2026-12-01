import { slugCandidates } from "@/domain/venue/registration";
import { AppError } from "./errors";
import type { Deps, Venue } from "./ports";

/**
 * The venue of a manager who has just created an account, with its own public slug. Signing up
 * again before confirming the e-mail keeps the venue and its slug, and takes the latest name until
 * the setup is completed.
 */
export async function openVenue(
  deps: Deps,
  managerId: string,
  input: { name: string; city: string },
): Promise<Venue> {
  const existing = await deps.repos.venues.managedBy(managerId);
  if (existing?.setupCompleted) return existing;
  if (existing) return deps.repos.venues.update(existing.id, input);
  for (const slug of slugCandidates(input.name)) {
    if (!(await deps.repos.venues.bySlug(slug))) {
      return deps.repos.venues.create({ name: input.name, city: input.city, slug }, managerId);
    }
  }
  throw new AppError("Taj naziv balona je zauzet. Dodajte grad ili deo grada u naziv.");
}
