import "server-only";
import type { AuthError } from "@supabase/supabase-js";
import { openVenue } from "@/application/registration";
import type { RegistrationInput } from "@/domain/venue/registration";
import { run } from "./action";
import { depsFor } from "./deps";
import { env } from "./env";
import { serviceClient, sessionClient } from "./supabase";

export type RegistrationOutcome =
  { kind: "signed_in" } | { kind: "confirm_email" } | { kind: "error"; message: string };

const EXISTS = "Nalog sa ovom e-poštom već postoji. Prijavite se.";

const AUTH_MESSAGES: Record<string, string> = {
  user_already_exists: EXISTS,
  email_exists: EXISTS,
  email_address_invalid: "Ova e-pošta se ne može koristiti. Upišite drugu.",
  weak_password: "Lozinka je preslaba. Izaberite dužu lozinku, sa slovima i brojevima.",
  signup_disabled: "Registracija novih balona trenutno nije uključena. Javite se LineUp timu.",
  email_provider_disabled:
    "Registracija novih balona trenutno nije uključena. Javite se LineUp timu.",
  over_email_send_rate_limit: "Previše pokušaja. Pokušajte ponovo za nekoliko minuta.",
  over_request_rate_limit: "Previše pokušaja. Pokušajte ponovo za nekoliko minuta.",
};

function authMessage(error: AuthError): string {
  const message = error.code ? AUTH_MESSAGES[error.code] : undefined;
  if (!message) console.error(error);
  return message ?? "Registracija nije uspela. Pokušajte ponovo.";
}

/**
 * Creates the manager's account and the venue. With e-mail confirmation on, the manager signs in
 * from the link in the e-mail; otherwise the session starts right away. A venue that cannot be
 * created takes the new account with it, so the manager can simply try again.
 */
export async function registerVenue(input: RegistrationInput): Promise<RegistrationOutcome> {
  const client = await sessionClient();
  const { data, error } = await client.auth.signUp({
    email: input.email,
    password: input.password,
    options: { emailRedirectTo: `${env().APP_URL}/auth/potvrda` },
  });
  if (error) return { kind: "error", message: authMessage(error) };
  const { user, session } = data;
  if (!user) return { kind: "error", message: "Registracija nije uspela. Pokušajte ponovo." };
  // With e-mail confirmation on, an address that already has an account returns a user without
  // identities instead of an error.
  if (user.identities?.length === 0) return { kind: "error", message: EXISTS };

  const service = serviceClient();
  const venue = await run(() =>
    openVenue(depsFor(service), user.id, { name: input.venueName, city: input.city }),
  );
  if (!venue.ok) {
    if (session) await client.auth.signOut();
    await service.auth.admin.deleteUser(user.id);
    return { kind: "error", message: venue.error };
  }
  return session ? { kind: "signed_in" } : { kind: "confirm_email" };
}

/**
 * The confirmation link signs the manager in. The LineUp e-mail template sends a token hash, which
 * works on any device; the default Supabase template sends a PKCE code, which only the browser that
 * signed up can exchange, although the e-mail is confirmed either way.
 */
export async function confirmEmail(link: {
  tokenHash: string | null;
  code: string | null;
}): Promise<boolean> {
  const client = await sessionClient();
  if (link.tokenHash) {
    return !(await client.auth.verifyOtp({ type: "email", token_hash: link.tokenHash })).error;
  }
  return link.code ? !(await client.auth.exchangeCodeForSession(link.code)).error : false;
}
