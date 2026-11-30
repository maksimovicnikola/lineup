import { availabilityGrid, type SlotSettings } from "../scheduling/slots";
import {
  addDays,
  dateOfWeekday,
  isValidTime,
  localDateTimeOf,
  parseTime,
  zonedToInstant,
  type IsoDate,
  type LocalDateTime,
  type LocalTime,
  type Weekday,
} from "../time/calendar";

export type VenueSettings = SlotSettings & {
  /** Dostupnost se zaključava ovog dana u nedelji pre kola; tada algoritam pravi kolo. */
  lockWeekday: Weekday;
  lockTime: LocalTime;
  /** Rok za potvrdu meča, u nedelji kola. */
  confirmWeekday: Weekday;
  confirmTime: LocalTime;
  /** Koliko sati pre roka se na Pregledu ističe podsetnik. */
  reminderHoursBeforeDeadline: number;
  /** Drugi rok: toliko sati posle roka za potvrdu meč bez potvrde ide menadžeru na odluku. */
  escalationHours: number;
  /** Otkazivanje do ovoliko sati pre meča je bez troška. */
  freeCancellationHours: number;
  /** Šablon poruke za Viber grupu; {kolo}, {liga}, {rok} i {link} se popunjavaju sami. */
  groupMessageTemplate: string;
};

const DEFAULT_GROUP_MESSAGE =
  "Kolo {kolo} ({liga}) je otvoreno. Potvrdite svoj meč preko ličnog linka do {rok}. Hvala!";

export const DEFAULT_SETTINGS: VenueSettings = {
  weekdays: [2, 3, 4],
  firstTime: "19:00",
  lastTime: "22:00",
  matchMinutes: 60,
  lockWeekday: 1,
  lockTime: "00:00",
  confirmWeekday: 1,
  confirmTime: "20:00",
  reminderHoursBeforeDeadline: 12,
  escalationHours: 12,
  freeCancellationHours: 24,
  groupMessageTemplate: DEFAULT_GROUP_MESSAGE,
};

/** Each instant comes with its reading on the venue's wall clock, for messages and labels. */
export type RoundDeadlines = {
  lockAt: Date;
  lockDeadline: LocalDateTime;
  confirmBy: Date;
  confirmDeadline: LocalDateTime;
  /** After this, a match nobody confirmed goes to the manager. */
  escalateAt: Date;
  escalateDeadline: LocalDateTime;
};

export function roundDeadlines(weekStart: IsoDate, settings: VenueSettings): RoundDeadlines {
  const lockDeadline = {
    date: dateOfWeekday(addDays(weekStart, -7), settings.lockWeekday),
    time: settings.lockTime,
  };
  const confirmDeadline = {
    date: dateOfWeekday(weekStart, settings.confirmWeekday),
    time: settings.confirmTime,
  };
  const confirmBy = zonedToInstant(confirmDeadline.date, confirmDeadline.time);
  const escalateAt = new Date(confirmBy.getTime() + settings.escalationHours * 3_600_000);
  return {
    lockAt: zonedToInstant(lockDeadline.date, lockDeadline.time),
    lockDeadline,
    confirmBy,
    confirmDeadline,
    escalateAt,
    escalateDeadline: localDateTimeOf(escalateAt),
  };
}

function firstMatchOfWeek(weekStart: IsoDate, settings: VenueSettings): Date | null {
  const [first] = availabilityGrid(settings);
  if (!first?.times[0]) return null;
  return zonedToInstant(dateOfWeekday(weekStart, first.weekday), first.times[0]);
}

export function validateSettings(settings: VenueSettings): string[] {
  const errors: string[] = [];
  if (settings.weekdays.length === 0) errors.push("Izaberite bar jedan dan.");
  if (!isValidTime(settings.firstTime) || !isValidTime(settings.lastTime)) {
    errors.push("Unesite termine u obliku 19:00.");
    return errors;
  }
  if (parseTime(settings.lastTime) < parseTime(settings.firstTime)) {
    errors.push("Poslednji termin mora biti posle prvog.");
  }
  if (settings.matchMinutes < 30 || settings.matchMinutes > 180) {
    errors.push("Trajanje meča mora biti između 30 i 180 minuta.");
  }
  if (settings.freeCancellationHours < 0 || settings.freeCancellationHours > 168) {
    errors.push("Otkazivanje bez troška mora biti između 0 i 168 sati.");
  }
  if (settings.escalationHours < 1 || settings.escalationHours > 72) {
    errors.push("Drugi rok mora biti 1 do 72 sata posle roka za potvrdu.");
  }
  if (!isValidTime(settings.lockTime) || !isValidTime(settings.confirmTime)) {
    errors.push("Unesite rokove u obliku 20:00.");
    return errors;
  }
  if (errors.length > 0) return errors;

  const sampleWeek = "2026-01-05";
  const firstMatch = firstMatchOfWeek(sampleWeek, settings);
  const deadlines = roundDeadlines(sampleWeek, settings);
  if (firstMatch) {
    if (firstMatch.getTime() - deadlines.lockAt.getTime() < 48 * 3_600_000) {
      errors.push("Između zaključavanja i prvog meča mora da ostane bar 48 h.");
    }
    if (deadlines.confirmBy.getTime() >= firstMatch.getTime()) {
      errors.push("Rok za potvrdu mora biti pre prvog meča u kolu.");
    } else if (deadlines.escalateAt.getTime() >= firstMatch.getTime()) {
      errors.push("Drugi rok mora biti pre prvog meča u kolu.");
    }
  }
  if (!settings.groupMessageTemplate.trim()) errors.push("Šablon poruke ne sme biti prazan.");
  return errors;
}
