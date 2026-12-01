import {
  dateOfWeekday,
  isValidDate,
  isValidTime,
  isoWeekday,
  sortWeekdays,
  timeRange,
  type IsoDate,
  type LocalTime,
  type Weekday,
} from "../time/calendar";

export type SlotRef = { date: IsoDate; time: LocalTime; courtId: string };

/** Weekly availability is stored as keys like "2@21:00" (utorak u 21:00). */
export type AvailabilityKey = string;

export type SlotSettings = {
  weekdays: readonly Weekday[];
  firstTime: LocalTime;
  lastTime: LocalTime;
  matchMinutes: number;
};

export function availabilityKey(weekday: Weekday, time: LocalTime): AvailabilityKey {
  return `${weekday}@${time}`;
}

export function slotAvailabilityKey(slot: Pick<SlotRef, "date" | "time">): AvailabilityKey {
  return availabilityKey(isoWeekday(slot.date), slot.time);
}

export function slotId(slot: SlotRef): string {
  return `${slot.date}T${slot.time}#${slot.courtId}`;
}

const SLOT_ID = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})#(.+)$/;

/** Reads a slot back from `slotId`; null when the text is not a valid slot. */
export function parseSlotId(id: string): SlotRef | null {
  const [, date = "", time = "", courtId = ""] = SLOT_ID.exec(id) ?? [];
  return isValidDate(date) && isValidTime(time) && courtId ? { date, time, courtId } : null;
}

export function sameSlot(a: SlotRef, b: SlotRef): boolean {
  return a.date === b.date && a.time === b.time && a.courtId === b.courtId;
}

export function weeklyTimes(settings: SlotSettings): LocalTime[] {
  return timeRange(settings.firstTime, settings.lastTime, settings.matchMinutes);
}

/** Every availability cell (dan × termin) a captain can mark. */
export function availabilityGrid(
  settings: SlotSettings,
): { weekday: Weekday; times: LocalTime[] }[] {
  const times = weeklyTimes(settings);
  return sortWeekdays(settings.weekdays).map((weekday) => ({ weekday, times }));
}

export function availabilityKeys(settings: SlotSettings): AvailabilityKey[] {
  return availabilityGrid(settings).flatMap(({ weekday, times }) =>
    times.map((time) => availabilityKey(weekday, time)),
  );
}

/** Slots (termin × teren) on one date; none on a day without league matches. */
export function dateSlots(
  date: IsoDate,
  settings: SlotSettings,
  courtIds: readonly string[],
): SlotRef[] {
  if (!settings.weekdays.includes(isoWeekday(date))) return [];
  return weeklyTimes(settings).flatMap((time) =>
    courtIds.map((courtId) => ({ date, time, courtId })),
  );
}

/** All slots (dan × termin × teren) in the week that starts on `weekStart`. */
export function weekSlots(
  weekStart: IsoDate,
  settings: SlotSettings,
  courtIds: readonly string[],
): SlotRef[] {
  return availabilityGrid(settings).flatMap(({ weekday, times }) => {
    const date = dateOfWeekday(weekStart, weekday);
    return times.flatMap((time) => courtIds.map((courtId) => ({ date, time, courtId })));
  });
}
