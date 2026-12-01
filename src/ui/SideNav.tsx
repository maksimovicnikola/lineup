"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useState, type ReactNode } from "react";

const MANAGER_NAV = [
  { href: "/pregled", label: "Pregled" },
  { href: "/kolo", label: "Kolo" },
  { href: "/tabela", label: "Tabela i rezultati" },
  { href: "/termini", label: "Slobodni termini" },
  { href: "/lige", label: "Lige" },
  { href: "/ekipe", label: "Ekipe i kapiteni" },
  { href: "/igraci", label: "Slobodni igrači" },
  { href: "/metrike", label: "Metrike pilota" },
  { href: "/podesavanja", label: "Podešavanja" },
] as const;

/**
 * Reflektor SideNav: dark in both themes, logo on top, venue name at the bottom. On a narrow
 * screen it is a bar above the content, and the menu opens below the bar.
 */
export function SideNav({ footer }: { footer: ReactNode }) {
  const pathname = usePathname();
  const menuId = useId();
  // The menu stays open only on the page it was opened on, so moving to another page closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  return (
    <nav className="rf-nav" aria-label="Glavni meni">
      <div className="lu-nav__bar">
        <Link href="/pregled" className="rf-nav__logo" aria-label="LineUp, početna">
          LINEUP
        </Link>
        <button
          type="button"
          className="lu-nav__toggle"
          aria-expanded={open}
          aria-controls={menuId}
          onClick={() => setOpenOn(open ? null : pathname)}
        >
          {open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
          Meni
        </button>
      </div>
      <div id={menuId} className="lu-nav__menu" data-open={open || undefined}>
        <div className="lu-nav__links">
          {MANAGER_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rf-nav__link"
              aria-current={
                pathname === item.href || pathname.startsWith(`${item.href}/`) ? "page" : undefined
              }
              onClick={() => setOpenOn(null)}
            >
              {item.label}
            </Link>
          ))}
        </div>
        <div className="lu-nav__footer">{footer}</div>
      </div>
    </nav>
  );
}
