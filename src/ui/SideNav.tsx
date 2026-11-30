"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export const MANAGER_NAV = [
  { href: "/pregled", label: "Pregled" },
  { href: "/kolo", label: "Kolo" },
  { href: "/lige", label: "Lige" },
  { href: "/ekipe", label: "Ekipe i kapiteni" },
  { href: "/igraci", label: "Slobodni igrači" },
  { href: "/podesavanja", label: "Podešavanja" },
] as const;

/** Reflektor SideNav: dark in both themes, logo on top, venue name at the bottom. */
export function SideNav({ footer }: { footer: ReactNode }) {
  const pathname = usePathname();
  return (
    <nav className="rf-nav" aria-label="Glavni meni">
      <Link href="/pregled" className="rf-nav__logo" aria-label="LineUp, početna">
        LINEUP
      </Link>
      <div className="lu-nav__links">
        {MANAGER_NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="rf-nav__link"
            aria-current={
              pathname === item.href || pathname.startsWith(`${item.href}/`) ? "page" : undefined
            }
          >
            {item.label}
          </Link>
        ))}
      </div>
      <div className="lu-nav__footer">{footer}</div>
    </nav>
  );
}
