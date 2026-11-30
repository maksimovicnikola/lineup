/** Calendar date in the venue's local time zone, formatted as YYYY-MM-DD. */
export type IsoDate = string;
/** Local wall-clock time formatted as HH:MM. */
export type LocalTime = string;
/** ISO weekday: 1 = Monday … 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
/** Wall-clock date and time in the venue, e.g. a deadline shown in a message. */
export type LocalDateTime = { date: IsoDate; time: LocalTime };

/** Monday to Sunday. */
export const WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 7];

const VENUE_TIME_ZONE = "Europe/Belgrade";

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(\d{2}):(\d{2})$/;

const WEEKDAY_LONG = ["Ponedeljak", "Utorak", "Sreda", "Četvrtak", "Petak", "Subota", "Nedelja"];
const WEEKDAY_SHORT = ["pon", "uto", "sre", "čet", "pet", "sub", "ned"];
const MONTH_SHORT = [
  "jan",
  "feb",
  "mar",
  "apr",
  "maj",
  "jun",
  "jul",
  "avg",
  "sep",
  "okt",
  "nov",
  "dec",
];
const MONTH_LONG = [
  "januar",
  "februar",
  "mart",
  "april",
  "maj",
  "jun",
  "jul",
  "avgust",
  "septembar",
  "oktobar",
  "novembar",
  "decembar",
];

function parseDate(date: IsoDate): { year: number; month: number; day: number } {
  const match = DATE_PATTERN.exec(date);
  if (!match) throw new Error(`Neispravan datum: ${date}`);
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

function toUtcDate(date: IsoDate): Date {
  const { year, month, day } = parseDate(date);
  return new Date(Date.UTC(year, month - 1, day));
}

function fromUtcDate(value: Date): IsoDate {
  return value.toISOString().slice(0, 10);
}

export function isValidDate(date: string): boolean {
  if (!DATE_PATTERN.test(date)) return false;
  return fromUtcDate(toUtcDate(date)) === date;
}

export function isoWeekday(date: IsoDate): Weekday {
  const day = toUtcDate(date).getUTCDay();
  return (day === 0 ? 7 : day) as Weekday;
}

export function addDays(date: IsoDate, days: number): IsoDate {
  const value = toUtcDate(date);
  value.setUTCDate(value.getUTCDate() + days);
  return fromUtcDate(value);
}

export function mondayOf(date: IsoDate): IsoDate {
  return addDays(date, 1 - isoWeekday(date));
}

export function dateOfWeekday(weekStart: IsoDate, weekday: Weekday): IsoDate {
  return addDays(mondayOf(weekStart), weekday - 1);
}

/** The first Monday from `date` on: `date` itself when it is a Monday. */
export function upcomingMonday(date: IsoDate): IsoDate {
  return isoWeekday(date) === 1 ? date : addDays(mondayOf(date), 7);
}

export function isWeekday(value: number): value is Weekday {
  return Number.isInteger(value) && value >= 1 && value <= 7;
}

export function sortWeekdays(weekdays: readonly Weekday[]): Weekday[] {
  return [...weekdays].sort((a, b) => a - b);
}

/** Minutes since midnight. */
export function parseTime(time: LocalTime): number {
  const match = TIME_PATTERN.exec(time);
  const hours = Number(match?.[1]);
  const minutes = Number(match?.[2]);
  if (!match || hours > 23 || minutes > 59) throw new Error(`Neispravno vreme: ${time}`);
  return hours * 60 + minutes;
}

export function isValidTime(time: string): boolean {
  try {
    parseTime(time);
    return true;
  } catch {
    return false;
  }
}

function formatTime(minutes: number): LocalTime {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

export function timeRange(first: LocalTime, last: LocalTime, durationMinutes: number): LocalTime[] {
  if (durationMinutes <= 0) throw new Error("Trajanje meča mora biti pozitivno.");
  const end = parseTime(last);
  const times: LocalTime[] = [];
  for (let current = parseTime(first); current <= end; current += durationMinutes) {
    times.push(formatTime(current));
  }
  return times;
}

function zoneOffsetMinutes(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return Math.round((asUtc - instant.getTime()) / 60000);
}

/** Converts a wall-clock date and time in the venue's zone to an absolute instant. */
export function zonedToInstant(date: IsoDate, time: LocalTime, timeZone = VENUE_TIME_ZONE): Date {
  const { year, month, day } = parseDate(date);
  const minutes = parseTime(time);
  const naiveUtc = Date.UTC(year, month - 1, day, Math.floor(minutes / 60), minutes % 60);
  const firstGuess = naiveUtc - zoneOffsetMinutes(new Date(naiveUtc), timeZone) * 60000;
  return new Date(naiveUtc - zoneOffsetMinutes(new Date(firstGuess), timeZone) * 60000);
}

/** The date of an instant in the venue's zone. */
export function localDateOf(instant: Date, timeZone = VENUE_TIME_ZONE): IsoDate {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(instant);
}

/** The date and time of an instant on the venue's wall clock. */
export function localDateTimeOf(instant: Date, timeZone = VENUE_TIME_ZONE): LocalDateTime {
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  }).format(instant);
  return { date: localDateOf(instant, timeZone), time };
}

export function weekdayName(weekday: Weekday): string {
  return WEEKDAY_LONG[weekday - 1] ?? "";
}

export function weekdayShort(weekday: Weekday): string {
  return WEEKDAY_SHORT[weekday - 1] ?? "";
}

/** "8. dec" */
export function formatDayMonthShort(date: IsoDate): string {
  const { month, day } = parseDate(date);
  return `${day}. ${MONTH_SHORT[month - 1]}`;
}

/** "Utorak, 8. dec" */
export function formatDateLong(date: IsoDate): string {
  return `${weekdayName(isoWeekday(date))}, ${formatDayMonthShort(date)}`;
}

/** "uto 8. dec" */
export function formatDateShort(date: IsoDate): string {
  return `${weekdayShort(isoWeekday(date))} ${formatDayMonthShort(date)}`;
}

/** "8. decembar" */
export function formatDayMonth(date: IsoDate): string {
  const { month, day } = parseDate(date);
  return `${day}. ${MONTH_LONG[month - 1]}`;
}

/** "8–10. decembar" or "30. novembar – 2. decembar" */
export function formatDateSpan(from: IsoDate, to: IsoDate): string {
  const start = parseDate(from);
  const end = parseDate(to);
  if (start.month === end.month) return `${start.day}–${end.day}. ${MONTH_LONG[end.month - 1]}`;
  return `${formatDayMonth(from)} – ${formatDayMonth(to)}`;
}

const WEEKDAY_ACCUSATIVE = [
  "ponedeljak",
  "utorak",
  "sredu",
  "četvrtak",
  "petak",
  "subotu",
  "nedelju",
];

/** "u sredu" */
export function onWeekday(weekday: Weekday): string {
  return `u ${WEEKDAY_ACCUSATIVE[weekday - 1]}`;
}

const WEEKDAY_GENITIVE = [
  "ponedeljka",
  "utorka",
  "srede",
  "četvrtka",
  "petka",
  "subote",
  "nedelje",
];

/** "srede", as in "do srede" */
export function weekdayGenitive(weekday: Weekday): string {
  return WEEKDAY_GENITIVE[weekday - 1] ?? "";
}
