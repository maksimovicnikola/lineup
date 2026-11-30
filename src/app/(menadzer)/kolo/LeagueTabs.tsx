import Link from "next/link";
import type { LeagueOption } from "@/application/rounds";

export const roundHref = (leagueId: string, number?: number) =>
  number ? `/kolo?liga=${leagueId}&kolo=${number}` : `/kolo?liga=${leagueId}`;

export const ALL_LEAGUES = "sve";

/** `current` is a league id, or ALL_LEAGUES on the page with every league. */
export function LeagueTabs({ leagues, current }: { leagues: LeagueOption[]; current: string }) {
  return (
    <nav className="lu-tabs" aria-label="Lige">
      <Link href="/kolo/sve" aria-current={current === ALL_LEAGUES ? "page" : undefined}>
        Sve lige
      </Link>
      {leagues.map((league) => (
        <Link
          key={league.id}
          href={roundHref(league.id)}
          aria-current={league.id === current ? "page" : undefined}
        >
          {league.name}
        </Link>
      ))}
    </nav>
  );
}
