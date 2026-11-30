import "server-only";
import { connection } from "next/server";
import type { Clock, Deps } from "@/application/ports";
import { ManualViberChannel } from "@/infrastructure/channels/viber";
import { HmacLinkTokens } from "@/infrastructure/links/hmac-tokens";
import type { LineupClient } from "@/infrastructure/supabase/client";
import { supabaseRepositories } from "@/infrastructure/supabase/repositories";
import { env } from "./env";
import { serviceClient } from "./supabase";

const systemClock: Clock = { now: () => new Date() };

/** The one place that decides which channel the pilot uses. */
const channel = new ManualViberChannel();

export function depsFor(client: LineupClient): Deps {
  const { LINK_SECRET, APP_URL } = env();
  return {
    repos: supabaseRepositories(client),
    clock: systemClock,
    tokens: new HmacLinkTokens(LINK_SECRET),
    channel,
    baseUrl: APP_URL,
  };
}

/**
 * For captain and player links; use cases verify the token before touching data.
 * Waits for the request, because use cases read the clock.
 */
export async function linkDeps(): Promise<Deps> {
  await connection();
  return depsFor(serviceClient());
}
