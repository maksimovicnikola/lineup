import { normalizePhone, type PhoneNumber } from "./phone";

export type ImportRow = { team: string; league: string; captain: string; phone: string };

export type NewTeam = { name: string; leagueId: string; captainName: string; phone: PhoneNumber };

export type ValidatedRow = {
  line: number;
  input: ImportRow;
  status: "ok" | "error";
  team: NewTeam | null;
  errors: string[];
};

export type ImportContext = {
  leagues: readonly { id: string; name: string }[];
  existingTeams: readonly { name: string; leagueId: string; phone: PhoneNumber | null }[];
};

export type ImportValidation = { rows: ValidatedRow[]; okCount: number; errorCount: number };

const normalizeName = (value: string) => value.trim().toLocaleLowerCase("sr-Latn");

export function validateTeamImport(
  rows: readonly ImportRow[],
  context: ImportContext,
): ImportValidation {
  const leagues = new Map(context.leagues.map((league) => [normalizeName(league.name), league]));
  const teamsInLeague = new Set(
    context.existingTeams.map((team) => `${team.leagueId}|${normalizeName(team.name)}`),
  );
  const phoneOwners = new Map<string, string>();
  for (const team of context.existingTeams) if (team.phone) phoneOwners.set(team.phone, team.name);

  const validated: ValidatedRow[] = [];
  rows.forEach((input, index) => {
    const name = input.team.trim();
    const captainName = input.captain.trim();
    if (!name && !input.league.trim() && !captainName && !input.phone.trim()) return;

    const errors: string[] = [];
    const league = leagues.get(normalizeName(input.league));
    const phone = normalizePhone(input.phone);

    if (!name) errors.push("Nema naziva ekipe");
    if (!league)
      errors.push(input.league.trim() ? `Nepoznata liga: ${input.league.trim()}` : "Nema lige");
    if (!captainName) errors.push("Nema kapitena");
    else if (!input.phone.trim()) errors.push("Nema telefona");
    else if (!phone) errors.push("Neispravan telefon");

    if (league && name) {
      const key = `${league.id}|${normalizeName(name)}`;
      if (teamsInLeague.has(key)) errors.push("Ekipa već postoji u ligi");
      else teamsInLeague.add(key);
    }
    if (phone) {
      const owner = phoneOwners.get(phone);
      if (owner) errors.push(`Isti telefon kao ${owner}`);
      else phoneOwners.set(phone, name);
    }

    const ok = errors.length === 0 && league && phone;
    validated.push({
      line: index + 1,
      input,
      status: ok ? "ok" : "error",
      team: ok ? { name, leagueId: league.id, captainName, phone } : null,
      errors,
    });
  });

  const okCount = validated.filter((row) => row.status === "ok").length;
  return { rows: validated, okCount, errorCount: validated.length - okCount };
}
