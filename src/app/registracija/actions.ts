"use server";

import { redirect } from "next/navigation";
import { validateRegistration, type RegistrationInput } from "@/domain/venue/registration";
import { text } from "@/server/form";
import { registerVenue } from "@/server/registration";
import { HONEYPOT } from "./honeypot";

export type RegistrationState = {
  error: string | null;
  errors: Partial<Record<keyof RegistrationInput, string>>;
  /** The account waits for the link from the e-mail. */
  confirmEmail?: boolean;
};

/** A bot that fills the hidden field sees the same answer as a person, but nothing is created. */
export async function registerAction(
  _: RegistrationState,
  form: FormData,
): Promise<RegistrationState> {
  if (text(form, HONEYPOT)) return { error: null, errors: {}, confirmEmail: true };
  const checked = validateRegistration({
    venueName: text(form, "venueName"),
    city: text(form, "city"),
    email: text(form, "email"),
    password: text(form, "password"),
  });
  if (!checked.ok) return { error: null, errors: checked.errors };
  const outcome = await registerVenue(checked.value);
  if (outcome.kind === "error") return { error: outcome.message, errors: {} };
  if (outcome.kind === "confirm_email") return { error: null, errors: {}, confirmEmail: true };
  redirect("/postavka");
}
