"use client";

import { useActionState, useState } from "react";
import { Button } from "@/ui/Button";
import { FormError, TextField } from "@/ui/primitives";
import { signIn, type SignInState } from "./actions";

const initial: SignInState = { error: null };

export function SignInForm() {
  const [state, action, pending] = useActionState(signIn, initial);
  const [email, setEmail] = useState("");
  return (
    <form action={action} className="lu-form">
      <TextField
        label="E-pošta"
        name="email"
        type="email"
        autoComplete="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        required
      />
      <TextField
        label="Lozinka"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      <FormError error={state.error} />
      <Button type="submit" variant="primary" size="l" block disabled={pending}>
        Prijavite se
      </Button>
    </form>
  );
}
