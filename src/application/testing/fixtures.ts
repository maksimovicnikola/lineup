import { availabilityGrid, availabilityKey } from "@/domain/scheduling/slots";
import type { League, Team } from "../ports";
import type { TestContext } from "./in-memory";

export const ALL_TIMES = ["19:00", "20:00", "21:00", "22:00"];

export function everySlot(ctx: TestContext): string[] {
  return availabilityGrid(ctx.venue.settings).flatMap(({ weekday, times }) =>
    times.map((time) => availabilityKey(weekday, time)),
  );
}

export async function addCourts(ctx: TestContext, count = 3) {
  return ctx.deps.repos.courts.replace(
    ctx.venue.id,
    Array.from({ length: count }, (_, index) => `Teren ${index + 1}`),
  );
}

export async function addLeague(
  ctx: TestContext,
  input: {
    name?: string;
    teams: number | string[];
    startDate?: string;
    availability?: (index: number) => string[];
  },
): Promise<{ league: League; teams: Team[] }> {
  const league = await ctx.deps.repos.leagues.create(ctx.venue.id, {
    name: input.name ?? "Liga A",
    legs: 1,
    startDate: input.startDate ?? "2026-12-07",
  });
  const names =
    typeof input.teams === "number"
      ? Array.from({ length: input.teams }, (_, index) => `${league.name} ekipa ${index + 1}`)
      : input.teams;
  const offset = ctx.db.teams.length;
  const created = await ctx.deps.repos.teams.createMany(
    ctx.venue.id,
    names.map((name, index) => ({
      name,
      leagueId: league.id,
      captainName: `Kapiten ${index + 1}`,
      phone: `+38164${String(1_000_000 + offset + index).padStart(7, "0")}`,
    })),
  );
  const teams: Team[] = [];
  for (const [index, team] of created.entries()) {
    teams.push(
      await ctx.deps.repos.teams.update(ctx.venue.id, team.id, {
        availability: input.availability?.(index) ?? everySlot(ctx),
        availabilityUpdatedAt: "2026-11-29T10:00:00.000Z",
      }),
    );
  }
  return { league, teams };
}
