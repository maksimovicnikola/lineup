import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import type { Clock, Deps } from "@/application/ports";
import { ManualViberChannel } from "@/infrastructure/channels/viber";
import { HmacLinkTokens } from "@/infrastructure/links/hmac-tokens";
import { supabaseRepositories, type LineupClient } from "@/infrastructure/supabase/repositories";
import { env } from "./env";
import { serviceClient, sessionClient } from "./supabase";

const systemClock: Clock = { now: () => new Date() };

/** The one place that decides which channel the pilot uses. */
const channel = new ManualViberChannel();

function depsFor(client: LineupClient): Deps {
  const { LINK_SECRET, APP_URL } = env();
  return {
    repos: supabaseRepositories(client),
    clock: systemClock,
    tokens: new HmacLinkTokens(LINK_SECRET),
    channel,
    baseUrl: APP_URL,
  };
}

export type ManagerContext = {
  deps: Deps;
  venueId: string;
  userEmail: string;
};

async function loadManager(): Promise<ManagerContext | null> {
  await connection();
  const client = await sessionClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return null;
  const membership = await client
    .from("venue_members")
    .select("venue_id")
    .eq("user_id", data.user.id)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (!membership.data) return null;
  return {
    deps: depsFor(client),
    venueId: membership.data.venue_id,
    userEmail: data.user.email ?? "",
  };
}

/** Per request: the signed-in manager and their venue, or a redirect to sign in. */
export const requireManager = cache(async (): Promise<ManagerContext> => {
  const manager = await loadManager();
  if (!manager) redirect("/ulaz");
  return manager;
});

export const findManager = cache(loadManager);

/**
 * For captain and player links; use cases verify the token before touching data.
 * Waits for the request, because use cases read the clock.
 */
export async function linkDeps(): Promise<Deps> {
  await connection();
  return depsFor(serviceClient());
}
