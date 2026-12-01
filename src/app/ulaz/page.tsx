import type { Metadata } from "next";
import Link from "next/link";
import { searchParam } from "@/app/_shared/params";
import { PhoneScreen } from "@/ui/PhoneScreen";
import { Logo, Note } from "@/ui/primitives";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Prijava menadžera · LineUp" };

const CONFIRMATION: Record<string, string> = {
  potvrdjena: "E-pošta je potvrđena. Prijavite se lozinkom koju ste izabrali.",
  istekla:
    "Link za potvrdu više ne važi. Ako ste već potvrdili e-poštu, prijavite se; ako niste, registrujte se ponovo istom e-poštom i stići će novi link.",
};

export default async function SignInPage({ searchParams }: PageProps<"/ulaz">) {
  const confirmation = CONFIRMATION[searchParam(await searchParams, "potvrda") ?? ""];
  return (
    <PhoneScreen theme="light">
      <Logo />
      <h1 className="lu-display">Prijava menadžera</h1>
      {confirmation && <Note>{confirmation}</Note>}
      <p className="lu-muted">
        Kapiteni i slobodni igrači ne prave nalog, već koriste svoj lični link.
      </p>
      <SignInForm />
      <p className="lu-center">
        Novi balon? <Link href="/registracija">Registrujte ga</Link>
      </p>
    </PhoneScreen>
  );
}
