import type { Metadata } from "next";
import { listTeams } from "@/application/teams";
import { searchParam } from "@/app/_shared/params";
import { count, NOUN } from "@/domain/text/plural";
import { requireManager } from "@/server/auth";
import { Button } from "@/ui/Button";
import { CopyButton, RegenerateLinkButton } from "@/ui/CopyButton";
import { DialogButton } from "@/ui/Dialog";
import { PageHeader, SelectField, StatusBadge, TextField } from "@/ui/primitives";
import { regenerateLinkAction } from "../_actions/teams";
import { NewTeamDialog } from "../_components/NewTeamDialog";
import { TeamImport } from "../_components/TeamImport";

export const metadata: Metadata = { title: "Ekipe i kapiteni · LineUp" };

/** The league filter value for every league, as it appears in the address. */
const ALL_LEAGUES = "sve";

export default async function TeamsPage({ searchParams }: PageProps<"/ekipe">) {
  const query = await searchParams;
  const { deps, venueId } = await requireManager();
  const league = searchParam(query, "liga");
  const search = searchParam(query, "q") ?? "";
  const availability = searchParam(query, "dostupnost") === "nije" ? "missing" : "all";
  const { rows, leagues, leagueId, total } = await listTeams(deps, venueId, {
    league: league === ALL_LEAGUES ? "all" : league,
    search,
    availability,
  });
  const leagueName = leagues.find((item) => item.id === leagueId)?.name;

  return (
    <>
      <PageHeader
        eyebrow={`${leagueName ?? "Sve lige"} · ${count(total, NOUN.team)}`}
        title="Ekipe i kapiteni"
        actions={
          <>
            <DialogButton label="Uvezi iz Excela" title="Uvoz ekipa iz Excela">
              <TeamImport />
            </DialogButton>
            <NewTeamDialog leagues={leagues} leagueName={leagueName} variant="strong" />
          </>
        }
      />
      <form className="lu-form-grid lu-filters" role="search" action="/ekipe">
        <TextField
          label="Pretraga"
          name="q"
          type="search"
          placeholder="Ekipa ili kapiten"
          defaultValue={search}
        />
        <SelectField label="Liga" name="liga" defaultValue={leagueId ?? ALL_LEAGUES}>
          <option value={ALL_LEAGUES}>Sve lige</option>
          {leagues.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Dostupnost"
          name="dostupnost"
          defaultValue={availability === "missing" ? "nije" : ""}
        >
          <option value="">Sve ekipe</option>
          <option value="nije">Nije uneta</option>
        </SelectField>
        <Button type="submit" variant="secondary">
          Prikaži
        </Button>
      </form>
      {rows.length === 0 ? (
        <p className="lu-card lu-card--muted">
          {total === 0
            ? "Još nema ekipa. Uvezite ih iz Excela ili dodajte jednu po jednu."
            : "Nijedna ekipa ne odgovara pretrazi."}
        </p>
      ) : (
        <div className="lu-table-wrap">
          <table className="lu-table lu-table--stack">
            <thead>
              <tr>
                <th scope="col">Ekipa</th>
                <th scope="col">Liga</th>
                <th scope="col">Kapiten</th>
                <th scope="col">Dostupnost</th>
                <th scope="col" className="lu-right">
                  Lični link kapitena
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="lu-strong">{row.name}</td>
                  <td data-label="Liga">{row.leagueName}</td>
                  <td data-label="Kapiten">
                    {row.captainName}
                    <div className="lu-muted">{row.phone}</div>
                  </td>
                  <td data-label="Dostupnost">
                    {row.availabilityEntered ? (
                      <span className="lu-dot">Uneta</span>
                    ) : (
                      <StatusBadge kind="wait">Nije uneta</StatusBadge>
                    )}
                  </td>
                  <td className="lu-right" data-label="Lični link kapitena">
                    <span className="lu-row lu-row--end">
                      <CopyButton value={row.link} label="Kopiraj link" />
                      <RegenerateLinkButton action={regenerateLinkAction.bind(null, row.id)} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="lu-muted">
        „Novi link“ odmah gasi stari. Koristite ga kada link dođe do pogrešne osobe ili kada ekipa
        promeni kapitena.
      </p>
    </>
  );
}
