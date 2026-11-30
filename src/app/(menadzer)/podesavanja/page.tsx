import type { Metadata } from "next";
import { settingsPage } from "@/application/venue";
import { requireManager } from "@/server/auth";
import { SettingsForm } from "./SettingsForm";

export const metadata: Metadata = { title: "Podešavanja · LineUp" };

export default async function SettingsPage() {
  const { deps, venueId } = await requireManager();
  return <SettingsForm {...await settingsPage(deps, venueId)} />;
}
