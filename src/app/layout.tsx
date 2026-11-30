import type { Metadata, Viewport } from "next";
import "../../design/reflektor/components/bundle.css";
import "../../design/reflektor/tokens.css";
import "./globals.css";
import "../ui/lineup.css";

export const metadata: Metadata = {
  title: "LineUp",
  description: "Organizacija liga u balonima",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="sr-Latn">
      <body>{children}</body>
    </html>
  );
}
