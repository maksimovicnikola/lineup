/**
 * Demo data for local development: one venue in Novi Sad with four leagues, past rounds with
 * results and ratings, and the current round in mixed states. Dates follow today, so the demo
 * always looks live.
 *
 * Run after `pnpm db:reset` with `pnpm db:seed`. Uses the secret key from `.env.local`.
 */
import { createClient } from "@supabase/supabase-js";
import {
  alternativesFor,
  cancelLateMatch,
  confirmMatch,
  markPlayerFound,
  noneFits,
  proposeSlot,
  ratePlayer,
  recordPlayerContact,
  saveAvailability,
} from "../src/application/captain";
import { rentSlot, savePublicSlots, slotsPage } from "../src/application/free-slots";
import { createLeague } from "../src/application/leagues";
import { captainLink, playerLink, signupLink } from "../src/application/links";
import { forwardProposal } from "../src/application/overview";
import { signupPlayer } from "../src/application/players";
import type { Deps, MatchRecord, Team } from "../src/application/ports";
import { answerMatchResult, reportMatchResult } from "../src/application/results";
import { approveAndSend, openRoundBoard, postponeMatch } from "../src/application/rounds";
import { importTeams } from "../src/application/teams";
import { FixedClock } from "../src/application/testing/in-memory";
import { saveSettings } from "../src/application/venue";
import { availabilityGrid, availabilityKey } from "../src/domain/scheduling/slots";
import { addDays, mondayOf, localDateOf, zonedToInstant } from "../src/domain/time/calendar";
import { DEFAULT_SETTINGS } from "../src/domain/venue/venue-settings";
import { ManualViberChannel } from "../src/infrastructure/channels/viber";
import { HmacLinkTokens } from "../src/infrastructure/links/hmac-tokens";
import type { Database } from "../src/infrastructure/supabase/database.types";
import { supabaseRepositories } from "../src/infrastructure/supabase/repositories";

process.loadEnvFile(".env.local");
const env = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} nije podešen u .env.local.`);
  return value;
};

const MANAGER = { email: "menadzer@lineup.test", password: "lineup-demo-2026" };
const ZONE = "Europe/Belgrade";

const admin = createClient<Database>(env("SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});
const clock = new FixedClock(new Date());
const deps: Deps = {
  repos: supabaseRepositories(admin),
  clock,
  tokens: new HmacLinkTokens(env("LINK_SECRET")),
  channel: new ManualViberChannel(),
  baseUrl: env("APP_URL"),
};

/** Deterministic pseudo random numbers, so every reset gives the same demo. */
function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}
const rand = random(2026);

const NAMES = [
  "Liman Kings",
  "Grbavica 021",
  "Detelinara",
  "Telep FC",
  "Rotkvarija",
  "Podbara United",
  "Adice Boys",
  "Sajlovo",
  "Klisa Stars",
  "Salajka",
  "Novo Naselje",
  "Veternik",
  "Futog Old Boys",
  "Petrovaradin",
  "Sremska Kamenica",
  "Bistrica",
  "Avijatičarsko",
  "Satelit",
  "Banatić",
  "Šangaj",
  "Kamenjar",
  "Tatarsko brdo",
  "Vidovdansko",
  "Slana bara",
  "Mali Liman",
  "Stari grad",
  "Bulevar 021",
  "Dunavski park",
  "Štrand",
  "Ribarac",
  "Kej FC",
  "Spens",
  "Železnička",
  "Futoški park",
  "Almaški kraj",
  "Ledinci",
  "Bukovac",
  "Čenej",
  "Rumenka",
  "Kać",
  "Budisava",
  "Kovilj",
  "Stepanovićevo",
  "Kisač",
  "Begeč",
  "Sremski Karlovci",
  "Paragovo",
  "Vrdnik",
  "Irig",
  "Beočin",
  "Temerin",
  "Bačka Palanka",
  "Kulpin",
  "Gložan",
  "Despotovo",
  "Silbaš",
  "Ratkovo",
  "Parage",
  "Nadalj",
  "Čurug",
  "Žabalj",
  "Gospođinci",
  "Đurđevo",
  "Šajkaš",
  "Titel",
  "Lok",
  "Mošorin",
  "Vilovo",
  "Gardinovci",
  "Zmajevo",
  "Sirig",
  "Bačko Dobro Polje",
];
const FIRST = [
  "Petar",
  "Ivan",
  "Nikola",
  "Dušan",
  "Marko",
  "Stefan",
  "Luka",
  "Milan",
  "Đorđe",
  "Aleksa",
  "Vuk",
  "Bojan",
];
const LAST = ["M.", "S.", "K.", "P.", "J.", "R.", "T.", "V.", "N.", "B.", "D.", "Ž."];
const LEAGUES = [
  { name: "Liga A", teams: 18 },
  { name: "Liga B", teams: 18 },
  { name: "Liga C", teams: 20 },
  { name: "Liga D", teams: 16 },
];
const PAST_ROUNDS = 4;

const pick = <T>(items: readonly T[]) => items[Math.floor(rand() * items.length)]!;

async function resetDemo() {
  await admin.from("venues").delete().eq("slug", "balon-liman");
  const { data } = await admin.auth.admin.listUsers();
  const old = data.users.find((user) => user.email === MANAGER.email);
  if (old) await admin.auth.admin.deleteUser(old.id);
}

async function createVenue() {
  const { data: user, error: userError } = await admin.auth.admin.createUser({
    ...MANAGER,
    email_confirm: true,
  });
  if (userError) throw userError;
  const { data: venue, error } = await admin
    .from("venues")
    .insert({ name: "Balon Liman", city: "Novi Sad", slug: "balon-liman" })
    .select()
    .single();
  if (error) throw error;
  const member = await admin
    .from("venue_members")
    .insert({ venue_id: venue.id, user_id: user.user.id });
  if (member.error) throw member.error;
  await saveSettings(deps, venue.id, {
    courts: ["Teren 1", "Teren 2", "Teren 3"],
    settings: DEFAULT_SETTINGS,
  });
  await admin.from("venues").update({ setup_completed: true }).eq("id", venue.id);
  return venue.id;
}

function token(link: string) {
  return link.split("/").at(-1)!;
}

const allSlots = availabilityGrid(DEFAULT_SETTINGS).flatMap(({ weekday, times }) =>
  times.map((time) => availabilityKey(weekday, time)),
);

async function addAvailability(teams: Team[]) {
  for (const team of teams) {
    const share = 0.55 + rand() * 0.45;
    const keys = allSlots.filter(() => rand() < share);
    await saveAvailability(
      deps,
      token(captainLink(deps, team)),
      keys.length ? keys : allSlots.slice(0, 3),
    );
  }
}

async function addPlayers(venueId: string) {
  const venue = (await deps.repos.venues.get(venueId))!;
  const players = [];
  for (let index = 0; index < 24; index += 1) {
    const result = await signupPlayer(deps, venue.slug, {
      name: `${pick(FIRST)} ${pick(LAST)}`,
      phone: `06${index % 2 ? 4 : 3}${String(7_000_000 + index * 137).padStart(7, "0")}`,
      position: index % 3 === 0 ? "goalkeeper" : index % 3 === 1 ? "field" : "both",
      weekdays: [2, 3, 4].filter(() => rand() < 0.75),
      consent: true,
    });
    if (!result.ok) throw new Error(JSON.stringify(result.errors));
    players.push(result.player);
  }
  return players;
}

const COMMENTS = [
  "Odličan golman, stigao na vreme.",
  "Pouzdan, igrao bi opet sa nama.",
  "",
  "Malo kasnio, ali dobar.",
  "",
];

async function playRound(
  venueId: string,
  leagueId: string,
  number: number,
  teamsById: Map<string, Team>,
  players: { id: string }[],
) {
  const page = await openRoundBoard(deps, venueId, { leagueId, number });
  if (page.kind !== "board") throw new Error(`Kolo ${number} nema tablu: ${page.kind}`);
  const { decisions, round: draft } = page.board;
  for (const decision of decisions) await postponeMatch(deps, venueId, decision.match.id);
  const { round } = await approveAndSend(deps, venueId, draft.id);
  return (await deps.repos.matches.list(venueId, { roundId: round.id }))
    .filter((match): match is Played => match.slot !== null && teamsById.has(match.homeTeamId))
    .map((match) => ({ match, players }));
}

const captainToken = (teams: Map<string, Team>, teamId: string) =>
  token(captainLink(deps, teams.get(teamId)!));

function at(date: string, time: string, hoursOffset = 0) {
  return new Date(zonedToInstant(date, time, ZONE).getTime() + hoursOffset * 3_600_000);
}

type Played = MatchRecord & { slot: NonNullable<MatchRecord["slot"]> };
type Answer = "confirm" | "dispute" | "none";

const goals = () => Math.floor(rand() * 7);

/** The home captain enters the score after the match; the away captain answers or stays silent. */
async function enterResult(home: string, away: string, match: Played, answer: Answer, now: Date) {
  const after = (hours: number) =>
    new Date(Math.min(at(match.slot.date, match.slot.time, hours).getTime(), now.getTime()));
  clock.set(after(3));
  await reportMatchResult(deps, home, match.id, { home: goals(), away: goals() });
  if (answer === "none") return;
  clock.set(after(5));
  await answerMatchResult(deps, away, match.id, answer === "confirm");
}

/**
 * Last week's exceptions: one score in Liga A stands unanswered, one in Liga B is disputed and
 * one in Liga C is missing.
 */
function lastWeekResult(leagueIndex: number, index: number): Answer | "missing" {
  if (leagueIndex === 0 && index === 0) return "none";
  if (leagueIndex === 1 && index === 1) return "dispute";
  if (leagueIndex === 2 && index === 2) return "missing";
  return "confirm";
}

async function main() {
  const now = new Date();
  const thisWeek = mondayOf(localDateOf(now, ZONE));
  const startDate = addDays(thisWeek, -7 * PAST_ROUNDS);

  await resetDemo();
  const venueId = await createVenue();

  const rows = LEAGUES.flatMap((league, leagueIndex) => {
    const offset = LEAGUES.slice(0, leagueIndex).reduce((sum, item) => sum + item.teams, 0);
    return Array.from({ length: league.teams }, (_, index) => ({
      team: NAMES[offset + index]!,
      league: league.name,
      captain: `${pick(FIRST)} ${pick(LAST)}`,
      phone: `06${(offset + index) % 3 === 0 ? 5 : 4}${String(1_200_000 + (offset + index) * 7_919).padStart(7, "0")}`,
    }));
  });

  clock.set(at(addDays(startDate, -7), "10:00"));
  const leagues = [];
  for (const league of LEAGUES) {
    leagues.push(await createLeague(deps, venueId, { name: league.name, legs: 1, startDate }));
  }
  await importTeams(deps, venueId, rows);
  const teams = await deps.repos.teams.list(venueId);
  const teamsById = new Map(teams.map((team) => [team.id, team]));
  await addAvailability(teams);
  const players = await addPlayers(venueId);

  let scoreMissing: Team | null = null;
  for (let number = 1; number <= PAST_ROUNDS; number += 1) {
    const weekStart = addDays(startDate, 7 * (number - 1));
    for (const [leagueIndex, league] of leagues.entries()) {
      clock.set(at(addDays(weekStart, -7), "10:00"));
      const played = await playRound(venueId, league.id, number, teamsById, players);
      for (const [index, { match }] of played.entries()) {
        const home = captainToken(teamsById, match.homeTeamId);
        const away = captainToken(teamsById, match.awayTeamId);
        clock.set(at(addDays(weekStart, -2), "12:00"));
        await confirmMatch(deps, home, match.id);
        await confirmMatch(deps, away, match.id);
        if (index % 3 === 0) {
          const player = players[(number * 7 + index) % players.length]!;
          await markPlayerFound(deps, home, match.id, player.id);
          clock.set(at(match.slot.date, match.slot.time, 3));
          await ratePlayer(deps, home, match.id, 3 + Math.floor(rand() * 3), pick(COMMENTS));
        }
        const result = number === PAST_ROUNDS ? lastWeekResult(leagueIndex, index) : "confirm";
        if (result === "missing") scoreMissing = teamsById.get(match.homeTeamId)!;
        else await enterResult(home, away, match, result, now);
      }
    }
  }

  const current = PAST_ROUNDS + 1;
  for (const [leagueIndex, league] of leagues.entries()) {
    clock.set(at(addDays(thisWeek, -7), "10:00"));
    const played = await playRound(venueId, league.id, current, teamsById, players);
    clock.set(now);
    for (const [index, { match }] of played.entries()) {
      const home = captainToken(teamsById, match.homeTeamId);
      const away = captainToken(teamsById, match.awayTeamId);
      const start = at(match.slot.date, match.slot.time);
      const changeable =
        start.getTime() - now.getTime() > DEFAULT_SETTINGS.freeCancellationHours * 3_600_000;
      if (start <= now || index % 4 !== 3) {
        await confirmMatch(deps, home, match.id);
        if (index % 5 !== 2 || start <= now) await confirmMatch(deps, away, match.id);
      }
      if (leagueIndex === 0 && index === 3 && changeable) {
        const options = await alternativesFor(deps, away, match.id);
        const slot = options.slots[0];
        if (slot) {
          await proposeSlot(deps, away, match.id, slot);
          if (leagueIndex === 0)
            await forwardProposal(deps, venueId, match.id).catch(() => undefined);
        }
      }
      if (leagueIndex === 1 && index === 3 && changeable) {
        const options = await alternativesFor(deps, home, match.id);
        if (options.slots[0]) await proposeSlot(deps, home, match.id, options.slots[0]);
      }
      if (leagueIndex === 0 && index === 1 && start > now) {
        const keeper = players.find((player) => player.position !== "field");
        if (keeper) await recordPlayerContact(deps, home, match.id, keeper.id, "goalkeeper");
      }
      if (leagueIndex === 2 && index === 3 && start > now) await noneFits(deps, home, match.id);
      if (leagueIndex === 3 && index === 3 && start > now) {
        clock.set(at(match.slot.date, match.slot.time, -18));
        const phone = teamsById.get(match.homeTeamId)!.captainPhone;
        await cancelLateMatch(deps, home, match.id, phone.slice(-3));
        clock.set(now);
      }
      // Of this week's played matches one in three waits for the other captain, one has no score.
      const ended = start.getTime() + DEFAULT_SETTINGS.matchMinutes * 60_000 <= now.getTime();
      if (ended && index % 3 !== 2) {
        await enterResult(home, away, match, index % 3 === 0 ? "none" : "confirm", now);
        clock.set(now);
      }
    }
  }

  // A captain in Liga A cleared the team's availability, so the next round shows a reminder.
  await deps.repos.teams.update(venueId, teams[1]!.id, { availability: [] });

  // The leagues fill the week, so free slots are the ones a late cancellation left; one is rented.
  await savePublicSlots(deps, venueId, { enabled: true, phone: "064 555 0101" });
  const free = (await slotsPage(deps, venueId)).days
    .flatMap((day) => day.cells)
    .filter((cell) => cell.kind === "free");
  if (free.length > 1) {
    await rentSlot(deps, venueId, { slot: free[0]!.slot, note: "Rekreativci, Marko" });
  }

  const someTeam = teams[0]!;
  console.log("\nDemo je spreman.");
  console.log(`Menadžer: ${deps.baseUrl}/ulaz  ·  ${MANAGER.email} / ${MANAGER.password}`);
  console.log(`Kapiten (${someTeam.name}): ${captainLink(deps, someTeam)}`);
  if (scoreMissing) {
    console.log(
      `Kapiten bez upisanog rezultata (${scoreMissing.name}): ${captainLink(deps, scoreMissing)}`,
    );
  }
  console.log(`Slobodan igrač: ${playerLink(deps, players[0]!)}`);
  console.log(`Prijava igrača: ${signupLink(deps, "balon-liman")}`);
  console.log(`Slobodni termini: ${deps.baseUrl}/slobodni/balon-liman\n`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
