"use client";

import { useState } from "react";
import { MIN_PASSWORD_LENGTH } from "@/domain/venue/registration";
import { Button } from "@/ui/Button";
import { FormError, Note, TextField } from "@/ui/primitives";
import { useFormAction } from "@/ui/use-form-action";
import { registerAction, type RegistrationState } from "./actions";
import { HONEYPOT } from "./honeypot";

const initial: RegistrationState = { error: null, errors: {} };

export function RegistrationForm() {
  const [state, onSubmit, pending] = useFormAction(registerAction, initial);
  const [email, setEmail] = useState("");
  const { errors } = state;
  if (state.confirmEmail) {
    return (
      <div className="lu-stack" role="status">
        <h2 className="lu-section-title">Proverite e-poštu</h2>
        <p>
          Poslali smo link za potvrdu na <strong>{email}</strong>. Otvorite ga na ovom uređaju i
          nastavićete pravo na podešavanje balona.
        </p>
        <Note>
          Ako poruka ne stigne za nekoliko minuta, pogledajte i folder za neželjenu poštu.
        </Note>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="lu-form" noValidate>
      <TextField
        label="Naziv balona"
        name="venueName"
        autoComplete="organization"
        placeholder="npr. Balon Liman"
        error={errors.venueName}
        required
      />
      <TextField
        label="Grad"
        name="city"
        autoComplete="address-level2"
        placeholder="npr. Novi Sad"
        error={errors.city}
        required
      />
      <TextField
        label="E-pošta menadžera"
        name="email"
        type="email"
        autoComplete="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={errors.email}
        required
      />
      <TextField
        label="Lozinka"
        name="password"
        type="password"
        autoComplete="new-password"
        help={`Bar ${MIN_PASSWORD_LENGTH} znakova.`}
        error={errors.password}
        required
      />
      <div className="lu-honeypot" aria-hidden="true">
        <label>
          Sajt
          <input type="text" name={HONEYPOT} tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <FormError error={state.error} />
      <Button type="submit" variant="primary" size="l" block disabled={pending}>
        Registrujte balon
      </Button>
    </form>
  );
}
