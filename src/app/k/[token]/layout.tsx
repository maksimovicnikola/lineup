import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { NIGHT } from "@/app/_shared/app-mark";
import { PERSONAL_LINK_METADATA } from "@/app/_shared/link";
import { PhoneScreen } from "@/ui/PhoneScreen";
import { CaptainManifest } from "./CaptainManifest";

export const metadata: Metadata = {
  title: "Kapiten · LineUp",
  ...PERSONAL_LINK_METADATA,
  appleWebApp: { capable: true, title: "LineUp" },
};

export const viewport: Viewport = { themeColor: NIGHT };

export default function CaptainLayout({ children }: LayoutProps<"/k/[token]">) {
  return (
    <PhoneScreen>
      <Suspense fallback={null}>
        <CaptainManifest />
      </Suspense>
      {children}
    </PhoneScreen>
  );
}
