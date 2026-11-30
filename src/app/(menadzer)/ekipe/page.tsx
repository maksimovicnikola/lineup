import type { Metadata } from "next";
import { Suspense } from "react";
import { listTeams } from "@/application/setup";
import { count, NOUN } from "@/domain/text/plural";
import { requireManager } from "@/server/deps";
import { Button } from "@/ui/Button";
import { CopyButton, RegenerateLinkButton } from "@/ui/CopyButton";
import { DialogButton } from "@/ui/Dialog";
import { FormDialog } from "@/ui/FormDialog";
import { PageHeader, SelectField, TextField } from "@/ui/primitives";
import { addTeamAction, regenerateLinkAction } from "../actions";
import { TeamImport } from "../TeamImport";

export const metadata: Metadata = { title: "Ekipe i kapiteni · LineUp" };

function single(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

async function Teams({ searchParams }: { searchParams: PageProps<"/ekipe">["searchParams"] }) {
  const params = await searchParams;
  const { deps, venueId } = await requireManager();
  const leagueParam = single(params.liga);
  const leagueList = await deps.repos.leagues.list(venueId);
  const filter = {
    leagueId:
      leagueParam === "sve"
        ? undefined
        : (leagueList.find((item) => item.id === leagueParam) ?? leagueList[0])?.id,
    search: single(params.q),
    availability: single(params.dostupnost) === "nije" ? ("missing" as const) : ("all" as const),
  };
  const { rows, leagues, total } = await listTeams(deps, venueId, filter);
  const league = leagues.find((item) => item.id === filter.leagueId);

  return (
    <>
      <PageHeader
        eyebrow={`${league?.name ?? "Sve lige"} · ${count(total, NOUN.team)}`}
        title="Ekipe i kapiteni"
        actions={
          <>
            <DialogButton label="Uvezi iz Excela" title="Uvoz ekipa iz Excela">
              <TeamImport />
            </DialogButton>
            <FormDialog
              label="Dodaj ekipu"
              title="Nova ekipa"
              submitLabel="Dodaj ekipu"
              variant="strong"
              action={addTeamAction}
            >
              <TextField label="Naziv ekipe" name="team" required />
              <SelectField label="Liga" name="league" defaultValue={league?.name} required>
                {leagues.map((item) => (
                  <option key={item.id} value={item.name}>
                    {item.name}
                  </option>
                ))}
              </SelectField>
              <TextField label="Kapiten" name="captain" autoComplete="off" required />
              <TextField
                label="Telefon kapitena"
                name="phone"
                type="tel"
                inputMode="tel"
                placeholder="064 123 4567"
                required
              />
            </FormDialog>
          </>
        }
      />
      <form className="lu-form-grid lu-filters" role="search" action="/ekipe">
        <TextField
          label="Pretraga"
          name="q"
          type="search"
          placeholder="Ekipa ili kapiten"
          defaultValue={filter.search}
        />
        <SelectField label="Liga" name="liga" defaultValue={filter.leagueId ?? "sve"}>
          <option value="sve">Sve lige</option>
          {leagues.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Dostupnost"
          name="dostupnost"
          defaultValue={filter.availability === "missing" ? "nije" : ""}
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
          <table className="lu-table">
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
                  <td>{row.leagueName}</td>
                  <td>
                    {row.captainName}
                    <div className="lu-muted">{row.phone}</div>
                  </td>
                  <td>
                    {row.availabilityEntered ? (
                      <span className="lu-dot">Uneta</span>
                    ) : (
                      <span className="rf-badge rf-badge--wait">Nije uneta</span>
                    )}
                  </td>
                  <td className="lu-right">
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

export default function TeamsPage(props: PageProps<"/ekipe">) {
  return (
    <Suspense fallback={<div className="lu-skeleton" aria-label="Učitavanje ekipa" />}>
      <Teams searchParams={props.searchParams} />
    </Suspense>
  );
}
