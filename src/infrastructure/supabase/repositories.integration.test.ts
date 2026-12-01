import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { confirmMatch, saveAvailability } from "@/application/captain";
import { releaseSlot, rentSlot, savePublicSlots } from "@/application/free-slots";
import { createLeague } from "@/application/leagues";
import { captainLink } from "@/application/links";
import { getOverview } from "@/application/overview";
import type { Deps } from "@/application/ports";
import { openVenue } from "@/application/registration";
import { answerMatchResult, reportMatchResult, setMatchResult } from "@/application/results";
import { approveAndSend, moveMatch, openRoundBoard } from "@/application/rounds";
import { importTeams } from "@/application/teams";
import { FixedClock } from "@/application/testing/in-memory";
import { saveCourts } from "@/application/venue";
import { ManualViberChannel } from "../channels/viber";
import { HmacLinkTokens } from "../links/hmac-tokens";
import type { LineupClient } from "./client";
import type { Database } from "./database.types";
import { supabaseRepositories } from "./repositories";

const url = process.env.SUPABASE_URL!;
const secret = process.env.SUPABASE_SECRET_KEY!;
const publishable = process.env.SUPABASE_PUBLISHABLE_KEY!;
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

const admin: LineupClient = createClient<Database>(url, secret, noSession);
const created = { venues: [] as string[], users: [] as string[] };

async function createVenue(name: string) {
  const { data, error } = await admin
    .from("venues")
    .insert({ name, city: "Novi Sad", slug: `test-${randomUUID().slice(0, 8)}` })
    .select()
    .single();
  if (error) throw error;
  created.venues.push(data.id);
  return data;
}

function depsFor(client: LineupClient, now: Date): Deps {
  return {
    repos: supabaseRepositories(client),
    clock: new FixedClock(now),
    tokens: new HmacLinkTokens("integration-secret-with-32-characters-at-least"),
    channel: new ManualViberChannel(),
    baseUrl: "http://localhost:3000",
  };
}

afterAll(async () => {
  if (created.venues.length) await admin.from("venues").delete().in("id", created.venues);
  for (const id of created.users) await admin.auth.admin.deleteUser(id);
});

describe("Supabase repositories", () => {
  it("runs a round from import to confirmation", async () => {
    const venue = await createVenue("Balon Test");
    const deps = depsFor(admin, new Date("2026-11-30T09:00:00Z"));
    await saveCourts(deps, venue.id, ["Teren 1", "Teren 2"]);
    const league = await createLeague(deps, venue.id, {
      name: "Liga A",
      legs: 1,
      startDate: "2026-12-07",
    });
    const imported = await importTeams(deps, venue.id, [
      { team: "Liman Kings", league: "Liga A", captain: "Petar M.", phone: "064 123 4567" },
      { team: "Grbavica 021", league: "Liga A", captain: "Ivan S.", phone: "063 555 1212" },
      { team: "Detelinara", league: "Liga A", captain: "Nikola K.", phone: "065 777 8899" },
      { team: "Telep FC", league: "Liga A", captain: "Dušan P.", phone: "064 222 3344" },
    ]);
    expect(imported.saved).toBe(4);

    const teams = await deps.repos.teams.list(venue.id, { leagueId: league.id });
    expect(teams.map((team) => team.name)).toEqual([
      "Liman Kings",
      "Grbavica 021",
      "Detelinara",
      "Telep FC",
    ]);
    const tokenOf = (teamId: string) => {
      const team = teams.find((candidate) => candidate.id === teamId)!;
      return captainLink(deps, team).split("/k/")[1]!;
    };
    for (const team of teams)
      await saveAvailability(deps, tokenOf(team.id), ["2@19:00", "2@20:00"]);

    const page = await openRoundBoard(deps, venue.id, { leagueId: league.id });
    if (page.kind !== "board") throw new Error(page.kind);
    const { board } = page;
    expect(board.stats).toMatchObject({ scheduled: 2, total: 2, withoutCommonSlot: 0 });

    const free = board.days[1]!.rows[3]!.cells[1]!;
    const moved = await moveMatch(deps, venue.id, {
      matchId: board.matches[0]!.id,
      slot: free.slot,
    });
    expect(moved.warnings).toHaveLength(2);
    await expect(
      moveMatch(deps, venue.id, { matchId: board.matches[1]!.id, slot: free.slot }),
    ).rejects.toThrow("Termin je zauzet.");

    const sent = await approveAndSend(deps, venue.id, board.round.id);
    expect(sent.delivery.url).toMatch(/^viber:\/\/forward\?text=/);

    const match = (await deps.repos.matches.list(venue.id, { roundId: board.round.id }))[0]!;
    await confirmMatch(deps, tokenOf(match.homeTeamId), match.id);
    await confirmMatch(deps, tokenOf(match.awayTeamId), match.id);

    const overviewDeps = depsFor(admin, new Date("2026-12-07T09:00:00Z"));
    const overview = await getOverview(overviewDeps, venue.id);
    expect(overview.kpis).toEqual({ confirmed: 1, waiting: 1, action: 0, total: 2 });
    const events = await deps.repos.events.list(venue.id, [match.id]);
    expect(events.map((event) => event.type)).toEqual([
      "match_confirmed_by_team",
      "match_confirmed_by_team",
      "match_confirmed",
    ]);
  });

  it("limits a signed-in manager to their own venues", async () => {
    const mine = await createVenue("Moj balon");
    const other = await createVenue("Tuđi balon");
    const email = `manager-${randomUUID().slice(0, 8)}@lineup.test`;
    const { data: user, error } = await admin.auth.admin.createUser({
      email,
      password: "lozinka-za-test",
      email_confirm: true,
    });
    if (error) throw error;
    created.users.push(user.user.id);
    await admin.from("venue_members").insert({ venue_id: mine.id, user_id: user.user.id });

    const client = createClient<Database>(url, publishable, noSession);
    const signIn = await client.auth.signInWithPassword({ email, password: "lozinka-za-test" });
    expect(signIn.error).toBeNull();

    const venues = await client.from("venues").select("id");
    expect(venues.data?.map((venue) => venue.id)).toEqual([mine.id]);

    const insert = await client
      .from("courts")
      .insert({ venue_id: other.id, name: "Upad", position: 1 });
    expect(insert.error).not.toBeNull();

    const repos = supabaseRepositories(client);
    await repos.courts.replace(mine.id, ["Teren 1"]);
    expect((await repos.courts.list(mine.id)).map((court) => court.name)).toEqual(["Teren 1"]);
    expect(await repos.venues.get(other.id)).toBeNull();
  });

  it("reads past the 1000-row limit and splits long id lists", async () => {
    const venue = await createVenue("Balon Stranice");
    const deps = depsFor(admin, new Date("2026-11-30T09:00:00Z"));
    await saveCourts(deps, venue.id, ["Teren 1"]);
    const league = await createLeague(deps, venue.id, {
      name: "Liga A",
      legs: 1,
      startDate: "2026-12-07",
    });
    await importTeams(deps, venue.id, [
      { team: "Liman Kings", league: "Liga A", captain: "Petar M.", phone: "064 123 4567" },
      { team: "Grbavica 021", league: "Liga A", captain: "Ivan S.", phone: "063 555 1212" },
    ]);
    const page = await openRoundBoard(deps, venue.id, { leagueId: league.id });
    if (page.kind !== "board") throw new Error(page.kind);
    const matchId = page.board.matches[0]!.id;
    await deps.repos.events.append(
      venue.id,
      Array.from({ length: 1_050 }, () => ({
        actor: "manager" as const,
        event: { type: "proposal_forwarded" as const, matchId },
        channel: "app",
        at: new Date(),
      })),
    );

    const otherIds = Array.from({ length: 150 }, () => randomUUID());
    const events = await deps.repos.events.list(venue.id, [...otherIds, matchId]);
    expect(events).toHaveLength(1_050);
    expect(new Set(events.map((event) => event.id)).size).toBe(1_050);
  });

  it("stores a captain's score, the dispute and the manager's final score", async () => {
    const venue = await createVenue("Balon Rezultati");
    const deps = depsFor(admin, new Date("2026-11-30T09:00:00Z"));
    await saveCourts(deps, venue.id, ["Teren 1"]);
    const league = await createLeague(deps, venue.id, {
      name: "Liga A",
      legs: 1,
      startDate: "2026-12-07",
    });
    await importTeams(deps, venue.id, [
      { team: "Liman Kings", league: "Liga A", captain: "Petar M.", phone: "064 123 4567" },
      { team: "Grbavica 021", league: "Liga A", captain: "Ivan S.", phone: "063 555 1212" },
    ]);
    const teams = await deps.repos.teams.list(venue.id, { leagueId: league.id });
    const tokenOf = (teamId: string) =>
      captainLink(
        deps,
        teams.find((team) => team.id === teamId)!,
      ).split("/k/")[1]!;
    for (const team of teams) await saveAvailability(deps, tokenOf(team.id), ["2@19:00"]);
    const page = await openRoundBoard(deps, venue.id, { leagueId: league.id });
    if (page.kind !== "board") throw new Error(page.kind);
    await approveAndSend(deps, venue.id, page.board.round.id);
    const match = page.board.matches[0]!;

    const after = depsFor(admin, new Date("2026-12-08T20:30:00Z"));
    await reportMatchResult(after, tokenOf(match.homeTeamId), match.id, { home: 2, away: 1 });
    await answerMatchResult(after, tokenOf(match.awayTeamId), match.id, false);
    expect((await after.repos.matches.get(venue.id, match.id))?.result).toMatchObject({
      home: 2,
      away: 1,
      status: "disputed",
      by: "home",
    });

    await setMatchResult(after, venue.id, match.id, { home: 1, away: 1 });
    const settled = (await after.repos.matches.get(venue.id, match.id))!.result!;
    expect(settled).toMatchObject({ home: 1, away: 1, status: "confirmed", by: "manager" });
    expect(Date.parse(settled.at)).toBe(Date.parse("2026-12-08T20:30:00Z"));
    const events = await after.repos.events.list(venue.id, [match.id]);
    expect(events.map((event) => event.type).slice(-3)).toEqual([
      "result_reported",
      "result_disputed",
      "result_set",
    ]);
    expect(events.at(-3)?.payload).toMatchObject({ side: "home", home: 2, away: 1 });
  });

  it("opens a registered venue that only its new manager can see", async () => {
    const email = `novi-${randomUUID().slice(0, 8)}@lineup.test`;
    const { data: user, error } = await admin.auth.admin.createUser({
      email,
      password: "lozinka-za-test",
      email_confirm: true,
    });
    if (error) throw error;
    created.users.push(user.user.id);

    const deps = depsFor(admin, new Date("2026-11-30T09:00:00Z"));
    const suffix = randomUUID().slice(0, 8);
    const name = `Balon ${suffix}`;
    const venue = await openVenue(deps, user.user.id, { name, city: "Novi Sad" });
    created.venues.push(venue.id);
    expect(venue).toMatchObject({ name, slug: `balon-${suffix}`, setupCompleted: false });
    expect((await openVenue(deps, user.user.id, { name, city: "Beograd" })).id).toBe(venue.id);

    const client = createClient<Database>(url, publishable, noSession);
    await client.auth.signInWithPassword({ email, password: "lozinka-za-test" });
    const own = await client.from("venues").select("id, city");
    expect(own.data).toEqual([{ id: venue.id, city: "Beograd" }]);
    expect((await supabaseRepositories(client).venues.managedBy(user.user.id))?.id).toBe(venue.id);
  });

  it("keeps rented slots per venue and away from anonymous visitors", async () => {
    const venue = await createVenue("Balon Termini");
    const deps = depsFor(admin, new Date("2026-11-30T09:00:00Z"));
    const [court] = await saveCourts(deps, venue.id, ["Teren 1"]);
    await savePublicSlots(deps, venue.id, { enabled: true, phone: "064 111 2233" });
    expect(await deps.repos.venues.get(venue.id)).toMatchObject({
      publicSlots: true,
      contactPhone: "+381641112233",
    });

    const slot = { date: "2026-12-01", time: "19:00", courtId: court!.id };
    const rental = await rentSlot(deps, venue.id, { slot, note: "Marko" });
    await expect(rentSlot(deps, venue.id, { slot, note: "" })).rejects.toThrow(
      "Termin je već iznajmljen.",
    );
    const week = { from: "2026-11-30", to: "2026-12-06" };
    expect(await deps.repos.rentals.list(venue.id, week)).toEqual([rental]);

    const anon = createClient<Database>(url, publishable, noSession);
    expect((await anon.from("slot_rentals").select("id")).data ?? []).toEqual([]);

    await releaseSlot(deps, venue.id, rental.id);
    expect(await deps.repos.rentals.list(venue.id, week)).toEqual([]);
  });

  it("refuses anonymous access", async () => {
    await createVenue("Javni test");
    const anon = createClient<Database>(url, publishable, noSession);
    const { data } = await anon.from("venues").select("id");
    expect(data ?? []).toEqual([]);
  });
});
