"use server";

import { redirect } from "next/navigation";
import { signInManager, signOutManager } from "@/server/auth";
import { text } from "@/server/form";

export type SignInState = { error: string | null };

export async function signIn(_: SignInState, form: FormData): Promise<SignInState> {
  const email = text(form, "email").trim();
  const password = text(form, "password");
  if (!email || !password) return { error: "Unesite e-poštu i lozinku." };
  const result = await signInManager(email, password);
  if (result === "wrong") return { error: "E-pošta ili lozinka nisu tačni." };
  if (result === "unconfirmed") {
    return {
      error:
        "Prvo potvrdite e-poštu: otvorite link koji smo vam poslali. Ako ga nema, registrujte se ponovo istom e-poštom i stići će novi.",
    };
  }
  redirect("/pregled");
}

export async function signOut() {
  await signOutManager();
  redirect("/ulaz");
}
