import type { Metadata } from "next";
import { PhoneScreen } from "@/ui/PhoneScreen";

export const metadata: Metadata = { title: "Prijava slobodnog igrača · LineUp" };

export default function SignupLayout({ children }: LayoutProps<"/prijava/[slug]">) {
  return <PhoneScreen>{children}</PhoneScreen>;
}
