import { availabilityKeys } from "@/domain/scheduling/slots";
import type { League, Team } from "../ports";
import { approveAndSend, openRoundBoard, type RoundBoard } from "../rounds";
import type { TestContext } from "./in-memory";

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
        availability: input.availability?.(index) ?? availabilityKeys(ctx.venue.settings),
        availabilityUpdatedAt: "2026-11-29T10:00:00.000Z",
      }),
    );
  }
  return { league, teams };
}

export async function openBoard(
  ctx: TestContext,
  input: { leagueId: string; number?: number },
): Promise<RoundBoard> {
  const page = await openRoundBoard(ctx.deps, ctx.venue.id, input);
  if (page.kind !== "board") throw new Error(`Kolo nema tablu: ${page.kind}`);
  return page.board;
}

/** Opens the round the league works on and sends it to the captains. */
export async function sendRound(ctx: TestContext, leagueId: string): Promise<RoundBoard> {
  const board = await openBoard(ctx, { leagueId });
  await approveAndSend(ctx.deps, ctx.venue.id, board.round.id);
  return board;
}
