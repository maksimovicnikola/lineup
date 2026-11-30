import type { Metadata } from "next";
import { Suspense } from "react";
import { requireManager } from "@/server/deps";
import { SettingsForm } from "./SettingsForm";

export const metadata: Metadata = { title: "Podešavanja · LineUp" };

async function Settings() {
  const { deps, venueId } = await requireManager();
  const [venue, courts] = await Promise.all([
    deps.repos.venues.get(venueId),
    deps.repos.courts.list(venueId),
  ]);
  if (!venue) return null;
  return (
    <SettingsForm
      venueName={venue.name}
      courts={courts.map((court) => court.name)}
      settings={venue.settings}
      channelLabel={deps.channel.label}
    />
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="lu-skeleton" aria-label="Učitavanje podešavanja" />}>
      <Settings />
    </Suspense>
  );
}
