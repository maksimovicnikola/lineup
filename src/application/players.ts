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
import {
  formatDayMonthShort,
  isWeekday,
  localDateOf,
  sortWeekdays,
  weekdayShort,
} from "@/domain/time/calendar";
import { AppError, NotFoundError, requireFound } from "./errors";
import { playerLink, signupLink } from "./links";
import { loadVenue, nameMap } from "./lookups";
import type { Deps, Player, RatingRecord, Venue } from "./ports";

async function venueBySlug(deps: Deps, slug: string) {
  return requireFound(await deps.repos.venues.bySlug(slug), "Balon nije pronađen.");
}

export async function signupPage(deps: Deps, slug: string) {
  const venue = await venueBySlug(deps, slug);
  return {
    venueName: venue.name,
    weekdays: sortWeekdays(venue.settings.weekdays),
    channelLabel: deps.channel.label,
  };
}

export type SignupResult =
  | { ok: true; player: Player; link: string }
  | { ok: false; errors: Partial<Record<keyof SignupInput, string>> };

/** A player who signs up again with the same phone is updated and back on the list. */
async function register(deps: Deps, venue: Venue, input: SignupInput): Promise<SignupResult> {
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

export async function signupPlayer(
  deps: Deps,
  slug: string,
  input: SignupInput,
): Promise<SignupResult> {
  return register(deps, await venueBySlug(deps, slug), input);
}

/** The manager adds a player who gave consent in person. */
export async function addPlayer(
  deps: Deps,
  venueId: string,
  input: SignupInput,
): Promise<SignupResult> {
  return register(deps, await loadVenue(deps, venueId), input);
}

const EXPIRED = "Link više ne važi. Prijavite se ponovo preko linka balona.";

async function resolvePlayer(deps: Deps, token: string) {
  const subject = deps.tokens.verify(token);
  if (!subject || subject.kind !== "player") throw new NotFoundError(EXPIRED);
  const player = await deps.repos.players.findById(subject.id);
  if (!player || player.linkVersion !== subject.version) throw new NotFoundError(EXPIRED);
  const venue = requireFound(await deps.repos.venues.get(player.venueId), EXPIRED);
  return { player, venue };
}

export function withTeamNames(
  ratings: readonly RatingRecord[],
  teamNames: ReadonlyMap<string, string>,
): Rating[] {
  return ratings.map((rating) => ({ ...rating, teamName: teamNames.get(rating.teamId) ?? "" }));
}

async function ratingsWithTeams(deps: Deps, venueId: string, playerId?: string) {
  const [ratings, teams] = await Promise.all([
    deps.repos.ratings.list(venueId, playerId ? { playerId } : undefined),
    deps.repos.teams.list(venueId),
  ]);
  return withTeamNames(ratings, nameMap(teams));
}

export async function playerProfile(deps: Deps, token: string) {
  const { player, venue } = await resolvePlayer(deps, token);
  const [ratings, matches] = await Promise.all([
    ratingsWithTeams(deps, venue.id, player.id),
    deps.repos.matches.list(venue.id, {}),
  ]);
  const summary = ratingSummary(ratings);
  const played = matches.filter(
    (match) => match.homePlayerId === player.id || match.awayPlayerId === player.id,
  ).length;
  return {
    player,
    venueName: venue.name,
    venueWeekdays: sortWeekdays(venue.settings.weekdays),
    positionLabel: POSITION_LABEL[player.position],
    average: summary.average,
    averageLabel: formatAverage(summary.average),
    count: summary.count,
    matches: played,
    statsLabel: `${count(summary.count, NOUN.rating)} · ${count(played, NOUN.match)}`,
    comments: summary.visibleComments.map((rating) => ({
      id: rating.id,
      teamName: rating.teamName,
      date: formatDayMonthShort(localDateOf(new Date(rating.createdAt))),
      score: rating.score,
      comment: rating.comment ?? "",
    })),
  };
}

export async function updateMyDays(deps: Deps, token: string, weekdays: readonly number[]) {
  const { player, venue } = await resolvePlayer(deps, token);
  const days = sortWeekdays(
    [...new Set(weekdays)].filter(isWeekday).filter((day) => venue.settings.weekdays.includes(day)),
  );
  if (days.length === 0) throw new AppError("Izaberite bar jedan dan.");
  return deps.repos.players.update(venue.id, player.id, { weekdays: days });
}

export async function leaveList(deps: Deps, token: string) {
  const { player } = await resolvePlayer(deps, token);
  return deps.repos.players.update(player.venueId, player.id, { active: false });
}

export async function listPlayers(deps: Deps, venueId: string) {
  const [venue, players, ratings] = await Promise.all([
    loadVenue(deps, venueId),
    deps.repos.players.list(venueId),
    ratingsWithTeams(deps, venueId),
  ]);
  const active = players.filter((player) => player.active);
  const rows = active
    .map((player) => {
      const summary = ratingSummary(ratings.filter((rating) => rating.playerId === player.id));
      const last = summary.visibleComments[0];
      return {
        id: player.id,
        name: player.name,
        phone: formatPhone(player.phone),
        positionLabel: POSITION_LABEL[player.position],
        daysLabel: player.weekdays.map(weekdayShort).join(", "),
        average: summary.average,
        ratingLabel: `${formatAverage(summary.average)} (${summary.count})`,
        lastComment: last
          ? { id: last.id, comment: last.comment ?? "", teamName: last.teamName }
          : null,
        delivery: deps.channel.prepare({
          kind: "direct",
          recipient: { name: player.name, phone: player.phone },
          title: player.name,
          body: "",
        }),
      };
    })
    .sort((a, b) => (b.average ?? -1) - (a.average ?? -1) || a.name.localeCompare(b.name, "sr"));
  const keepers = active.filter((player) => player.position !== "field").length;
  return {
    rows,
    summary: `${count(active.length, NOUN.player)} · ${count(keepers, NOUN.goalkeeper)}`,
    signupLink: signupLink(deps, venue.slug),
    venueWeekdays: sortWeekdays(venue.settings.weekdays),
    channelLabel: deps.channel.label,
  };
}

/** Where the QR code in the venue points to. */
/** The public signup address, for the QR code on the venue's notice board. */
export async function signupTarget(deps: Deps, venueId: string) {
  const { slug } = await loadVenue(deps, venueId);
  return { link: signupLink(deps, slug), slug };
}

export async function hideComment(deps: Deps, venueId: string, ratingId: string) {
  await deps.repos.ratings.setHidden(venueId, ratingId, true);
}
