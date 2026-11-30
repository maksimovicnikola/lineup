import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { optional } from "./results";

export type LineupClient = SupabaseClient<Database>;

/** The venue the user manages; the oldest membership wins when there are several. */
export async function managedVenueId(client: LineupClient, userId: string): Promise<string | null> {
  const membership = optional(
    await client
      .from("venue_members")
      .select("venue_id")
      .eq("user_id", userId)
      .order("created_at")
      .limit(1)
      .maybeSingle(),
  );
  return membership?.venue_id ?? null;
}
