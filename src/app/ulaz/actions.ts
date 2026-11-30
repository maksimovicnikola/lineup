"use server";

import { redirect } from "next/navigation";
import { signInManager, signOutManager } from "@/server/auth";
import { text } from "@/server/form";

export type SignInState = { error: string | null };

export async function signIn(_: SignInState, form: FormData): Promise<SignInState> {
  const email = text(form, "email").trim();
  const password = text(form, "password");
  if (!email || !password) return { error: "Unesite e-poštu i lozinku." };
  if (!(await signInManager(email, password))) return { error: "E-pošta ili lozinka nisu tačni." };
  redirect("/pregled");
}

export async function signOut() {
  await signOutManager();
  redirect("/ulaz");
}
