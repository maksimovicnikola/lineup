/**
 * Opens a venue for a new manager: creates the sign-in account and an empty venue, so the
 * manager starts with the setup wizard. Sign-up is closed; the LineUp team runs this.
 *
 *   pnpm manager:create <email> <password> "<venue name>" <slug>
 */
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/infrastructure/supabase/database.types";

process.loadEnvFile(".env.local");

const [email, password, name, slug] = process.argv.slice(2);
if (!email || !password || !name || !slug) {
  console.error('Upotreba: pnpm manager:create <email> <lozinka> "<naziv balona>" <slug>');
  process.exit(1);
}
if (password.length < 12) {
  console.error("Lozinka mora imati bar 12 znakova.");
  process.exit(1);
}

const admin = createClient<Database>(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function main(email: string, password: string, name: string, slug: string) {
  const user = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (user.error) throw user.error;
  const venue = await admin.from("venues").insert({ name, city: "", slug }).select().single();
  if (venue.error) {
    await admin.auth.admin.deleteUser(user.data.user.id);
    throw venue.error;
  }
  const member = await admin
    .from("venue_members")
    .insert({ venue_id: venue.data.id, user_id: user.data.user.id });
  if (member.error) throw member.error;
  console.log(`Nalog ${email} upravlja balonom ${name}. Prijava: ${process.env.APP_URL}/ulaz`);
}

main(email, password, name, slug).catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
