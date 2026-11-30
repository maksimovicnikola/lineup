import {
  dateOfWeekday,
  isoWeekday,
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

export function parseAvailabilityKey(key: AvailabilityKey): { weekday: Weekday; time: LocalTime } {
  const [weekday, time] = key.split("@");
  const day = Number(weekday);
  if (!time || !Number.isInteger(day) || day < 1 || day > 7) {
    throw new Error(`Neispravna dostupnost: ${key}`);
  }
  return { weekday: day as Weekday, time };
}

export function slotAvailabilityKey(slot: Pick<SlotRef, "date" | "time">): AvailabilityKey {
  return availabilityKey(isoWeekday(slot.date), slot.time);
}

export function slotId(slot: SlotRef): string {
  return `${slot.date}T${slot.time}#${slot.courtId}`;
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
  return [...settings.weekdays].sort((a, b) => a - b).map((weekday) => ({ weekday, times }));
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
