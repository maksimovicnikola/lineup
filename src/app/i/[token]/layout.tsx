import type { Metadata } from "next";
import { PERSONAL_LINK_METADATA } from "@/app/_shared/link";
import { PhoneScreen } from "@/ui/PhoneScreen";

export const metadata: Metadata = { title: "Slobodan igrač · LineUp", ...PERSONAL_LINK_METADATA };

export default function PlayerLayout({ children }: LayoutProps<"/i/[token]">) {
  return <PhoneScreen>{children}</PhoneScreen>;
}
