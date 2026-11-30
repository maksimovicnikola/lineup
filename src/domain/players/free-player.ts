import { normalizePhone, type PhoneNumber } from "../teams/phone";
import { isWeekday, isoWeekday, sortWeekdays, type IsoDate, type Weekday } from "../time/calendar";

export type Position = "goalkeeper" | "field" | "both";
export type WantedPosition = Exclude<Position, "both">;

export const POSITIONS: readonly Position[] = ["goalkeeper", "field", "both"];

export const POSITION_LABEL: Record<Position, string> = {
  goalkeeper: "Golman",
  field: "Igrač u polju",
  both: "Golman i polje",
};

/** "traži golmana", "traži igrača u polju" */
export const WANTED_ACCUSATIVE: Record<WantedPosition, string> = {
  goalkeeper: "golmana",
  field: "igrača u polju",
};

export function isWantedPosition(value: unknown): value is WantedPosition {
  return value === "goalkeeper" || value === "field";
}

/** For a row of choice chips, where the long labels do not fit. */
export const POSITION_SHORT_LABEL: Record<Position, string> = {
  goalkeeper: "Golman",
  field: "Polje",
  both: "Oba",
};

function isPosition(value: string): value is Position {
  return (POSITIONS as readonly string[]).includes(value);
}

export type FreePlayer = {
  id: string;
  name: string;
  phone: PhoneNumber;
  position: Position;
  weekdays: Weekday[];
  active: boolean;
};

export type Rating = {
  id: string;
  playerId: string;
  teamId: string;
  teamName: string;
  matchId: string;
  score: number;
  comment: string | null;
  hidden: boolean;
  createdAt: string;
};

export type SignupInput = {
  name: string;
  phone: string;
  position: string;
  weekdays: number[];
  consent: boolean;
};

export type SignupValue = Pick<FreePlayer, "name" | "phone" | "position" | "weekdays">;

export type Validation<T, K extends string> =
  { ok: true; value: T } | { ok: false; errors: Partial<Record<K, string>> };

export function validateSignup(
  input: SignupInput,
): Validation<SignupValue, "name" | "phone" | "position" | "weekdays" | "consent"> {
  const errors: Partial<Record<"name" | "phone" | "position" | "weekdays" | "consent", string>> =
    {};
  const name = input.name.trim();
  const phone = normalizePhone(input.phone);
  const weekdays = [...new Set(input.weekdays)].filter(isWeekday);
  const { position } = input;

  if (name.length < 2) errors.name = "Unesite ime i prezime.";
  if (!phone) errors.phone = "Unesite broj mobilnog telefona, npr. 064 123 4567.";
  if (!isPosition(position)) errors.position = "Izaberite poziciju.";
  if (weekdays.length === 0) errors.weekdays = "Izaberite bar jedan dan.";
  if (!input.consent) errors.consent = "Potrebna je saglasnost.";

  if (Object.keys(errors).length > 0 || !phone || !isPosition(position)) {
    return { ok: false, errors };
  }
  return { ok: true, value: { name, phone, position, weekdays: sortWeekdays(weekdays) } };
}

export function playersForMatch(
  players: readonly FreePlayer[],
  matchDate: IsoDate,
  wanted: WantedPosition,
): FreePlayer[] {
  const weekday = isoWeekday(matchDate);
  return players.filter(
    (player) =>
      player.active &&
      player.weekdays.includes(weekday) &&
      (player.position === wanted || player.position === "both"),
  );
}

export type RatingSummary = { average: number | null; count: number; visibleComments: Rating[] };

export function ratingSummary(ratings: readonly Rating[]): RatingSummary {
  if (ratings.length === 0) return { average: null, count: 0, visibleComments: [] };
  const total = ratings.reduce((sum, rating) => sum + rating.score, 0);
  const visibleComments = ratings
    .filter((rating) => !rating.hidden && rating.comment?.trim())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { average: total / ratings.length, count: ratings.length, visibleComments };
}

export function formatAverage(average: number | null): string {
  return average === null ? "—" : average.toFixed(1).replace(".", ",");
}

export function validateRating(score: number, comment: string): string | null {
  if (!Number.isInteger(score) || score < 1 || score > 5) return "Izaberite ocenu od 1 do 5.";
  if (comment.length > 500) return "Komentar može imati najviše 500 znakova.";
  return null;
}
