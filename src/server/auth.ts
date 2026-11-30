import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import type { Deps } from "@/application/ports";
import { managedVenueId } from "@/infrastructure/supabase/client";
import { depsFor } from "./deps";
import { sessionClient } from "./supabase";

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
  const venueId = await managedVenueId(client, data.user.id);
  if (!venueId) return null;
  return { deps: depsFor(client), venueId, userEmail: data.user.email ?? "" };
}

/** Per request: the signed-in manager and their venue, or a redirect to sign in. */
export const requireManager = cache(async (): Promise<ManagerContext> => {
  const manager = await loadManager();
  if (!manager) redirect("/ulaz");
  return manager;
});

/** False when the e-mail or the password is wrong. */
export async function signInManager(email: string, password: string): Promise<boolean> {
  const client = await sessionClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  return !error;
}

export async function signOutManager(): Promise<void> {
  const client = await sessionClient();
  await client.auth.signOut();
}
