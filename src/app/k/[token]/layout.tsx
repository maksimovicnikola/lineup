import type { Metadata } from "next";
import { PERSONAL_LINK_METADATA } from "@/app/_shared/link";
import { PhoneScreen } from "@/ui/PhoneScreen";

export const metadata: Metadata = { title: "Kapiten · LineUp", ...PERSONAL_LINK_METADATA };

export default function CaptainLayout({ children }: LayoutProps<"/k/[token]">) {
  return <PhoneScreen>{children}</PhoneScreen>;
}
