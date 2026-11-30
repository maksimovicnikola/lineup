import type { Metadata } from "next";
import { PhoneScreen } from "@/ui/PhoneScreen";
import { Logo } from "@/ui/primitives";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Prijava menadžera · LineUp" };

export default function SignInPage() {
  return (
    <PhoneScreen theme="light">
      <Logo />
      <h1 className="lu-display">Prijava menadžera</h1>
      <p className="lu-muted">
        Nalog menadžera otvara LineUp tim. Kapiteni i slobodni igrači ne prave nalog, već koriste
        svoj lični link.
      </p>
      <SignInForm />
    </PhoneScreen>
  );
}
