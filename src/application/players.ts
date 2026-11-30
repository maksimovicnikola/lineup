import {
  POSITION_LABEL,
  formatAverage,
  ratingSummary,
  validateSignup,
  type Rating,
  type SignupInput,
} from "@/domain/players/free-player";
import { formatPhone } from "@/domain/teams/phone";
import { count, NOUN } from "@/domain/text/plural";
import { formatDayMonth, localDateOf, weekdayShort, type Weekday } from "@/domain/time/calendar";
import { AppError, NotFoundError, requireFound } from "./errors";
import type { Deps, Player, PreparedDelivery } from "./ports";

export function playerLink(deps: Deps, player: Pick<Player, "id" | "linkVersion">): string {
  const token = deps.tokens.sign({ kind: "player", id: player.id, version: player.linkVersion });
  return `${deps.baseUrl}/i/${token}`;
}

export function signupLink(deps: Deps, venueSlug: string): string {
  return `${deps.baseUrl}/prijava/${venueSlug}`;
}

async function venueBySlug(deps: Deps, slug: string) {
  return requireFound(await deps.repos.venues.bySlug(slug), "Balon nije pronađen.");
}

export async function signupPage(deps: Deps, slug: string) {
  const venue = await venueBySlug(deps, slug);
  return {
    venueName: venue.name,
    weekdays: [...venue.settings.weekdays].sort((a, b) => a - b),
    channelLabel: deps.channel.label,
  };
}

export type SignupResult =
  | { ok: true; player: Player; link: string }
  | { ok: false; errors: Partial<Record<keyof SignupInput, string>> };

export async function signupPlayer(
  deps: Deps,
  slug: string,
  input: SignupInput,
): Promise<SignupResult> {
  const venue = await venueBySlug(deps, slug);
  const validation = validateSignup(input);
  if (!validation.ok) return { ok: false, errors: validation.errors };
  const existing = await deps.repos.players.findByPhone(venue.id, validation.value.phone);
  const player = existing
    ? await deps.repos.players.update(venue.id, existing.id, {
        name: validation.value.name,
        position: validation.value.position,
        weekdays: validation.value.weekdays,
        active: true,
      })
    : await deps.repos.players.create(venue.id, validation.value);
  return { ok: true, player, link: playerLink(deps, player) };
}

const EXPIRED = "Link više ne važi. Prijavite se ponovo preko linka balona.";

async function resolvePlayer(deps: Deps, token: string): Promise<Player> {
  const subject = deps.tokens.verify(token);
  if (!subject || subject.kind !== "player") throw new NotFoundError(EXPIRED);
  const player = await deps.repos.players.findById(subject.id);
  if (!player || player.linkVersion !== subject.version) throw new NotFoundError(EXPIRED);
  return player;
}

async function ratingsWithTeams(deps: Deps, venueId: string, playerId?: string): Promise<Rating[]> {
  const [ratings, teams] = await Promise.all([
    deps.repos.ratings.list(venueId, playerId ? { playerId } : undefined),
    deps.repos.teams.list(venueId),
  ]);
  const names = new Map(teams.map((team) => [team.id, team.name]));
  return ratings.map((rating) => ({ ...rating, teamName: names.get(rating.teamId) ?? "" }));
}

function daysLabel(weekdays: readonly Weekday[]) {
  return weekdays.map(weekdayShort).join(", ");
}

export async function playerProfile(deps: Deps, token: string) {
  const player = await resolvePlayer(deps, token);
  const venue = requireFound(await deps.repos.venues.get(player.venueId), EXPIRED);
  const ratings = await ratingsWithTeams(deps, venue.id, player.id);
  const summary = ratingSummary(ratings);
  const matches = (await deps.repos.matches.list(venue.id, {})).filter(
    (match) => match.homePlayerId === player.id || match.awayPlayerId === player.id,
  );
  return {
    player,
    venueName: venue.name,
    venueWeekdays: [...venue.settings.weekdays].sort((a, b) => a - b),
    positionLabel: POSITION_LABEL[player.position],
    average: summary.average,
    averageLabel: formatAverage(summary.average),
    count: summary.count,
    matches: matches.length,
    statsLabel: `${count(summary.count, NOUN.rating)} · ${count(matches.length, NOUN.match)}`,
    comments: summary.visibleComments.map((rating) => ({
      id: rating.id,
      teamName: rating.teamName,
      date: shortDate(rating.createdAt),
      score: rating.score,
      comment: rating.comment ?? "",
    })),
  };
}

function shortDate(iso: string): string {
  const [day, month] = formatDayMonth(localDateOf(new Date(iso))).split(" ");
  return `${day} ${month!.slice(0, 3)}`;
}

export async function updateMyDays(deps: Deps, token: string, weekdays: readonly number[]) {
  const player = await resolvePlayer(deps, token);
  const venue = requireFound(await deps.repos.venues.get(player.venueId), EXPIRED);
  const allowed = new Set<number>(venue.settings.weekdays);
  const days = [...new Set(weekdays)].filter((day) => allowed.has(day)).sort((a, b) => a - b);
  if (days.length === 0) throw new AppError("Izaberite bar jedan dan.");
  return deps.repos.players.update(venue.id, player.id, { weekdays: days as Weekday[] });
}

export async function leaveList(deps: Deps, token: string) {
  const player = await resolvePlayer(deps, token);
  return deps.repos.players.update(player.venueId, player.id, { active: false });
}

export async function listPlayers(deps: Deps, venueId: string) {
  const venue = requireFound(await deps.repos.venues.get(venueId), "Balon nije pronađen.");
  const [players, ratings] = await Promise.all([
    deps.repos.players.list(venueId),
    ratingsWithTeams(deps, venueId),
  ]);
  const active = players.filter((player) => player.active);
  const rows = active
    .map((player) => {
      const summary = ratingSummary(ratings.filter((rating) => rating.playerId === player.id));
      const delivery: PreparedDelivery = deps.channel.prepare({
        kind: "direct",
        recipient: { name: player.name, phone: player.phone },
        title: player.name,
        body: "",
      });
      const last = summary.visibleComments[0];
      return {
        id: player.id,
        name: player.name,
        phone: formatPhone(player.phone),
        positionLabel: player.position === "field" ? "Polje" : POSITION_LABEL[player.position],
        daysLabel: daysLabel(player.weekdays),
        average: summary.average,
        ratingLabel: `${formatAverage(summary.average)} (${summary.count})`,
        lastComment: last
          ? { id: last.id, comment: last.comment ?? "", teamName: last.teamName }
          : null,
        delivery,
      };
    })
    .sort((a, b) => (b.average ?? -1) - (a.average ?? -1) || a.name.localeCompare(b.name, "sr"));
  const keepers = active.filter((player) => player.position !== "field").length;
  return {
    rows,
    summary: `${count(active.length, NOUN.player)} · ${count(keepers, NOUN.goalkeeper)}`,
    signupLink: signupLink(deps, venue.slug),
    channelLabel: deps.channel.label,
  };
}

export async function hideComment(deps: Deps, venueId: string, ratingId: string) {
  await deps.repos.ratings.setHidden(venueId, ratingId, true);
}
