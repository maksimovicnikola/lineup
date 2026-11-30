"use server";

import { redirect } from "next/navigation";
import { completeSetup } from "@/application/setup";
import { saveCourts, saveSettings, saveSlotSettings, saveVenueBasics } from "@/application/venue";
import type { SlotSettings } from "@/domain/scheduling/slots";
import { DEFAULT_SETTINGS, type VenueSettings } from "@/domain/venue/venue-settings";
import { asManager, redirectOnSuccess, toFormState } from "@/server/action";
import { numberOr, text, texts, weekdays } from "@/server/form";
import type { ActionResult, FormState } from "@/ui/action-result";

function slotSettingsOf(form: FormData): SlotSettings {
  return {
    weekdays: weekdays(form),
    firstTime: text(form, "firstTime"),
    lastTime: text(form, "lastTime"),
    matchMinutes: numberOr(form, "matchMinutes", DEFAULT_SETTINGS.matchMinutes),
  };
}

function settingsOf(form: FormData): VenueSettings {
  return {
    ...slotSettingsOf(form),
    lockWeekday: weekdays(form, "lockWeekday")[0] ?? DEFAULT_SETTINGS.lockWeekday,
    lockTime: text(form, "lockTime"),
    confirmWeekday: weekdays(form, "confirmWeekday")[0] ?? DEFAULT_SETTINGS.confirmWeekday,
    confirmTime: text(form, "confirmTime"),
    reminderHoursBeforeDeadline: numberOr(
      form,
      "reminderHours",
      DEFAULT_SETTINGS.reminderHoursBeforeDeadline,
    ),
    escalationHours: numberOr(form, "escalationHours", DEFAULT_SETTINGS.escalationHours),
    freeCancellationHours: numberOr(
      form,
      "freeCancellationHours",
      DEFAULT_SETTINGS.freeCancellationHours,
    ),
    groupMessageTemplate: text(form, "groupMessageTemplate"),
  };
}

export async function saveSettingsAction(_: FormState, form: FormData): Promise<FormState> {
  const result = await asManager(({ deps, venueId }) =>
    saveSettings(deps, venueId, { courts: texts(form, "court"), settings: settingsOf(form) }),
  );
  return toFormState(result, () => "Izmene su sačuvane.");
}

export async function setupBasicsAction(_: FormState, form: FormData): Promise<FormState> {
  const result = await asManager(({ deps, venueId }) =>
    saveVenueBasics(deps, venueId, { name: text(form, "name"), city: text(form, "city") }),
  );
  return redirectOnSuccess(result, "/postavka?korak=courts");
}

export async function setupCourtsAction(_: FormState, form: FormData): Promise<FormState> {
  const result = await asManager(({ deps, venueId }) =>
    saveCourts(deps, venueId, texts(form, "court")),
  );
  return redirectOnSuccess(result, "/postavka?korak=slots");
}

export async function setupSlotsAction(_: FormState, form: FormData): Promise<FormState> {
  const result = await asManager(({ deps, venueId }) =>
    saveSlotSettings(deps, venueId, slotSettingsOf(form)),
  );
  return redirectOnSuccess(result, "/postavka?korak=leagues");
}

export async function completeSetupAction(): Promise<ActionResult> {
  const result = await asManager(({ deps, venueId }) => completeSetup(deps, venueId));
  if (!result.ok) return result;
  redirect("/pregled");
}
