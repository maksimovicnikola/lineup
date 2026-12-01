import type { Metadata } from "next";
import Link from "next/link";
import { PhoneScreen } from "@/ui/PhoneScreen";
import { Logo } from "@/ui/primitives";
import { RegistrationForm } from "./RegistrationForm";

export const metadata: Metadata = { title: "Registracija balona · LineUp" };

export default function RegistrationPage() {
  return (
    <PhoneScreen theme="light">
      <Logo />
      <h1 className="lu-display">Registrujte balon</h1>
      <p className="lu-muted">
        Nalog je za menadžera balona. Posle registracije unosite terene, termine, lige i ekipe;
        kapiteni i slobodni igrači ne prave nalog, već dobijaju lični link.
      </p>
      <RegistrationForm />
      <p className="lu-center">
        Već imate nalog? <Link href="/ulaz">Prijavite se</Link>
      </p>
    </PhoneScreen>
  );
}
