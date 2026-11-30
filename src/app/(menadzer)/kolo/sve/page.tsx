import type { Metadata } from "next";
import { openAllRounds, type LeagueRoundRow } from "@/application/all-leagues";
import { count, NOUN } from "@/domain/text/plural";
import { addDays, formatDateSpan } from "@/domain/time/calendar";
import { requireManager } from "@/server/auth";
import { Button, ButtonLink } from "@/ui/Button";
import { ChannelAction } from "@/ui/ChannelButton";
import { List, ListItem, Note, PageHeader, StatusBadge, type BadgeKind } from "@/ui/primitives";
import { approveAndSendAllAction } from "../../_actions/round";
import { ALL_LEAGUES, LeagueTabs, roundHref } from "../LeagueTabs";

export const metadata: Metadata = { title: "Sve lige · Kolo · LineUp" };

function badgeOf(row: LeagueRoundRow, week: string | null): { kind: BadgeKind; label: string } {
  if (row.status === null) return { kind: "wait", label: "Nema ekipa" };
  if (row.status === "sent") return { kind: "ok", label: "Poslato" };
  if (row.ready) return { kind: "ok", label: "Spremno" };
  if (row.withoutSlot > 0) return { kind: "decide", label: "Traži odluku" };
  return { kind: "wait", label: row.weekStart === week ? "Bez mečeva" : "Kasnija nedelja" };
}

function metaOf(row: LeagueRoundRow): string {
  if (row.number === null) return "Za raspored su potrebne bar dve ekipe.";
  const parts = [`${row.scheduled}/${row.total} mečeva raspoređeno`];
  if (row.withoutSlot > 0) parts.push(`${count(row.withoutSlot, NOUN.match)} bez termina`);
  if (row.missingAvailability > 0) {
    parts.push(`${count(row.missingAvailability, NOUN.team)} bez dostupnosti`);
  }
  if (row.weekStart) parts.push(formatDateSpan(row.weekStart, addDays(row.weekStart, 6)));
  return parts.join(" · ");
}

export default async function AllLeaguesRoundPage() {
  const { deps, venueId } = await requireManager();
  const { week, rows } = await openAllRounds(deps, venueId);
  const ready = rows.filter((row) => row.ready);
  const leagues = rows.map((row) => row.league);

  return (
    <>
      <PageHeader
        eyebrow={week ? `Sve lige · ${formatDateSpan(week, addDays(week, 6))}` : "Sve lige"}
        title="Kolo za sve lige"
        actions={
          ready.length > 0 ? (
            <ChannelAction
              action={approveAndSendAllAction}
              label={`Odobri i pošalji sve (${count(ready.length, NOUN.league)})`}
              variant="primary"
            />
          ) : (
            <Button variant="primary" disabled title="Nijedno kolo nije spremno za slanje">
              Odobri i pošalji sve
            </Button>
          )
        }
      />
      <LeagueTabs leagues={leagues} current={ALL_LEAGUES} />
      {rows.length === 0 ? (
        <div className="lu-card">
          <p>Još nema liga. Napravite ligu i dodajte ekipe da biste rasporedili prvo kolo.</p>
          <div className="lu-actions">
            <ButtonLink href="/lige" variant="primary">
              Napravi ligu
            </ButtonLink>
          </div>
        </div>
      ) : (
        <List label="Kolo po ligama">
          {rows.map((row) => {
            const badge = badgeOf(row, week);
            return (
              <ListItem
                key={row.league.id}
                title={
                  <span className="lu-row">
                    {row.number === null
                      ? row.league.name
                      : `${row.league.name} · Kolo ${row.number}`}
                    <StatusBadge kind={badge.kind}>{badge.label}</StatusBadge>
                  </span>
                }
                meta={metaOf(row)}
                action={
                  <ButtonLink
                    variant="item"
                    href={
                      row.number === null
                        ? `/ekipe?liga=${row.league.id}`
                        : roundHref(row.league.id, row.number)
                    }
                  >
                    {row.number === null ? "Dodaj ekipe" : "Otvori"}
                  </ButtonLink>
                }
              />
            );
          })}
        </List>
      )}
      <Note>
        Kada otvorite ovu stranu, aplikacija pravi predlog kola za svaku ligu, jednu za drugom, pa
        se termini različitih liga ne preklapaju. „Odobri i pošalji sve“ šalje sva spremna kola iste
        nedelje i priprema jednu poruku za grupu kapitena. Ligu sa mečom bez termina prvo otvorite i
        rešite.
      </Note>
    </>
  );
}
