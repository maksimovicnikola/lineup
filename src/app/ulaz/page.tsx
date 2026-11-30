import type { Metadata } from "next";
import { Logo } from "@/ui/primitives";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Prijava menadžera · LineUp" };

export default function SignInPage() {
  return (
    <main className="lu-phone" data-theme="light">
      <div className="lu-phone__inner">
        <Logo />
        <h1 className="lu-display">Prijava menadžera</h1>
        <p className="lu-muted">
          Nalog menadžera otvara LineUp tim. Kapiteni i slobodni igrači ne prave nalog, već koriste
          svoj lični link.
        </p>
        <SignInForm />
      </div>
    </main>
  );
}
