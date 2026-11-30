"use server";

import { redirect } from "next/navigation";
import { sessionClient } from "@/server/supabase";
import { text } from "@/server/action";

export type SignInState = { error: string | null; email: string };

export async function signIn(_: SignInState, form: FormData): Promise<SignInState> {
  const email = text(form, "email").trim();
  const password = text(form, "password");
  if (!email || !password) return { error: "Unesite e-poštu i lozinku.", email };
  const client = await sessionClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) return { error: "E-pošta ili lozinka nisu tačni.", email };
  redirect("/pregled");
}

export async function signOut() {
  const client = await sessionClient();
  await client.auth.signOut();
  redirect("/ulaz");
}
