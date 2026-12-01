import type { PostgrestError } from "@supabase/supabase-js";
import { AppError } from "@/application/errors";

/** Unique constraints the user can fix, with the message to show for each. */
const UNIQUE_MESSAGES: Record<string, string> = {
  matches_one_per_slot: "Termin je zauzet.",
  slot_rentals_one_per_slot: "Termin je već iznajmljen.",
  teams_phone_per_venue: "Taj broj telefona već ima kapiten druge ekipe.",
  teams_league_id_name_key: "Ekipa već postoji u ligi.",
  leagues_venue_id_name_key: "Liga sa tim nazivom već postoji.",
  free_players_venue_id_phone_key: "Igrač sa tim brojem je već prijavljen.",
  ratings_player_id_match_id_team_id_key: "Igrač je već ocenjen za ovaj meč.",
  venues_slug_key: "Balon sa tim nazivom se upravo prijavio. Pokušajte ponovo.",
};

function fail(error: PostgrestError): never {
  if (error.code === "23505") {
    const constraint = Object.keys(UNIQUE_MESSAGES).find((name) => error.message.includes(name));
    throw new AppError(constraint ? UNIQUE_MESSAGES[constraint]! : "Podatak već postoji.");
  }
  throw new Error(`Supabase: ${error.message}`);
}

type Result<T> = { data: T; error: PostgrestError | null };

/** Data a query must return. */
export function required<T>(result: Result<T>): NonNullable<T> {
  if (result.error) fail(result.error);
  if (result.data === null || result.data === undefined) {
    throw new Error("Supabase: prazan odgovor.");
  }
  return result.data;
}

/** A row that may not exist. */
export function optional<T>(result: Result<T>): T | null {
  if (result.error) fail(result.error);
  return result.data;
}

/** A write that returns no rows. */
export function check(result: { error: PostgrestError | null }): void {
  if (result.error) fail(result.error);
}

/** PostgREST returns at most this many rows per request (`max_rows`). */
const PAGE_SIZE = 1000;

/** Reads every page of a query; the query needs a unique order so pages do not overlap. */
export async function allPages<T>(
  page: (from: number, to: number) => PromiseLike<Result<T[] | null>>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const batch = required(await page(from, from + PAGE_SIZE - 1));
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) return rows;
  }
}

/** Ids go into the request URL, so long lists are split into several requests. */
export function chunks<T>(items: readonly T[], size = 100): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}
