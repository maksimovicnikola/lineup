import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "@/infrastructure/supabase/database.types";
import type { LineupClient } from "@/infrastructure/supabase/client";
import { env } from "./env";

/**
 * Next.js memoizes identical GET requests during a render, so a page that writes and then reads
 * again (opening a round drafts it, then shows it) would get the rows from before the write. A
 * signal opts the request out of that.
 */
const freshFetch: typeof fetch = (input, init) =>
  fetch(input, { ...init, signal: init?.signal ?? new AbortController().signal });

/** Client acting as the signed-in manager; RLS limits it to their venues. */
export async function sessionClient(): Promise<LineupClient> {
  const store = await cookies();
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = env();
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    global: { fetch: freshFetch },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (items) => {
        try {
          for (const { name, value, options } of items) store.set(name, value, options);
        } catch {
          // Server Components cannot set cookies; the proxy refreshes the session instead.
        }
      },
    },
  });
}

let service: LineupClient | null = null;

/**
 * Bypasses RLS. Only for captain and player link flows, after the signed token has been
 * verified, and every query is scoped to the venue the token resolves to.
 */
export function serviceClient(): LineupClient {
  if (service) return service;
  const { SUPABASE_URL, SUPABASE_SECRET_KEY } = env();
  service = createClient<Database>(SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: freshFetch },
  });
  return service;
}
