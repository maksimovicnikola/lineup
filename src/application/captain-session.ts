import { sideOf } from "@/domain/matches/match";
import { AppError, NotFoundError, requireFound } from "./errors";
import { loadMatch, loadRound, nameMap } from "./lookups";
import type { Court, Deps, League, Team, Venue } from "./ports";

export type CaptainSession = { team: Team; venue: Venue; league: League; courts: Court[] };

const EXPIRED = "Link više ne važi. Zatražite novi od menadžera balona.";

export async function resolveCaptain(deps: Deps, token: string): Promise<CaptainSession> {
  const subject = deps.tokens.verify(token);
  if (!subject || subject.kind !== "captain") throw new NotFoundError(EXPIRED);
  const team = await deps.repos.teams.findById(subject.id);
  if (!team || team.linkVersion !== subject.version) throw new NotFoundError(EXPIRED);
  const [venue, league, courts] = await Promise.all([
    deps.repos.venues.get(team.venueId),
    deps.repos.leagues.get(team.venueId, team.leagueId),
    deps.repos.courts.list(team.venueId),
  ]);
  return {
    team,
    venue: requireFound(venue, EXPIRED),
    league: requireFound(league, EXPIRED),
    courts,
  };
}

/** A match of the captain's team in a published round. */
export async function loadCaptainMatch(deps: Deps, token: string, matchId: string) {
  const session = await resolveCaptain(deps, token);
  const match = await loadMatch(deps, session.venue.id, matchId);
  const side = sideOf(match, session.team.id);
  const round = await loadRound(deps, session.venue.id, match.roundId);
  if (round.status !== "sent") throw new AppError("Kolo još nije objavljeno.");
  return { session, match, side, round };
}

export async function leagueTeamNames(deps: Deps, session: CaptainSession) {
  return nameMap(await deps.repos.teams.list(session.venue.id, { leagueId: session.league.id }));
}
