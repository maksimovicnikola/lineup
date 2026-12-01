import type { SignupInput } from "@/domain/players/free-player";
import { isWeekday, type Weekday } from "@/domain/time/calendar";

export function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

export function texts(form: FormData, name: string): string[] {
  return form.getAll(name).filter((value): value is string => typeof value === "string");
}

/** Use cases validate ranges; this only keeps an empty or garbled field from becoming 0. */
export function numberOr(form: FormData, name: string, fallback: number): number {
  const value = text(form, name).trim();
  const parsed = Number(value);
  return value && Number.isFinite(parsed) ? parsed : fallback;
}

/** Goals of both teams; an empty field fails the score check of the use case. */
export function scoreInput(form: FormData): { home: number; away: number } {
  return { home: numberOr(form, "home", Number.NaN), away: numberOr(form, "away", Number.NaN) };
}

export function weekdays(form: FormData, name = "weekday"): Weekday[] {
  return texts(form, name).map(Number).filter(isWeekday);
}

/** The signup form, shared by the public page and the manager's "add player" dialog. */
export function signupInput(form: FormData): SignupInput {
  return {
    name: text(form, "name"),
    phone: text(form, "phone"),
    position: text(form, "position"),
    weekdays: weekdays(form),
    consent: text(form, "consent") === "on",
  };
}
