import type { Metadata } from "next";
import { PhoneScreen } from "@/ui/PhoneScreen";

export const metadata: Metadata = { title: "Slobodni termini · LineUp" };

export default function FreeSlotsLayout({ children }: LayoutProps<"/slobodni/[slug]">) {
  return <PhoneScreen>{children}</PhoneScreen>;
}
