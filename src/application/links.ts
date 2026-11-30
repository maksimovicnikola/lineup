import type { Deps, Player, Team } from "./ports";

/** Personal link of a team's captain; a new link version makes the old one stop working. */
export function captainLink(deps: Deps, team: Pick<Team, "id" | "linkVersion">): string {
  const token = deps.tokens.sign({ kind: "captain", id: team.id, version: team.linkVersion });
  return `${deps.baseUrl}/k/${token}`;
}

export function playerLink(deps: Deps, player: Pick<Player, "id" | "linkVersion">): string {
  const token = deps.tokens.sign({ kind: "player", id: player.id, version: player.linkVersion });
  return `${deps.baseUrl}/i/${token}`;
}

/** Public signup page of a venue, for the QR code in the venue. */
export function signupLink(deps: Deps, venueSlug: string): string {
  return `${deps.baseUrl}/prijava/${venueSlug}`;
}
