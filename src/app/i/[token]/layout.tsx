import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Slobodan igrač · LineUp",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function PlayerLayout({ children }: LayoutProps<"/i/[token]">) {
  return (
    <main className="lu-phone" data-theme="dark">
      <div className="lu-phone__inner">{children}</div>
    </main>
  );
}
