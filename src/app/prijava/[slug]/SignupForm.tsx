"use client";

import { useFormAction } from "@/ui/use-form-action";
import type { CSSProperties } from "react";
import type { Weekday } from "@/domain/time/calendar";
import { Button } from "@/ui/Button";
import { FormError, TextField } from "@/ui/primitives";
import { signupAction, type SignupState } from "./actions";

const initial: SignupState = { error: null, errors: {} };

const POSITIONS = [
  { value: "goalkeeper", label: "Golman" },
  { value: "field", label: "Polje" },
  { value: "both", label: "Oba" },
];

function FieldError({ id, error }: { id: string; error?: string }) {
  return error ? (
    <span id={id} className="lu-error">
      {error}
    </span>
  ) : null;
}

export function SignupForm({
  slug,
  days,
}: {
  slug: string;
  days: { weekday: Weekday; label: string }[];
}) {
  const [state, onSubmit, pending] = useFormAction(signupAction.bind(null, slug), initial);
  const { errors } = state;
  return (
    <form onSubmit={onSubmit} className="lu-stack lu-grow" noValidate>
      <TextField
        label="Ime i prvo slovo prezimena"
        name="name"
        autoComplete="name"
        placeholder="npr. Marko J."
        error={errors.name}
        required
      />
      <TextField
        label="Broj telefona (Viber)"
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="06x xxx xxxx"
        error={errors.phone}
        required
      />
      <fieldset className="lu-fieldset" aria-describedby="position-error">
        <legend>Pozicija</legend>
        <div className="lu-chips" style={{ "--chips": 3 } as CSSProperties}>
          {POSITIONS.map((position, index) => (
            <label key={position.value} className="lu-chip">
              <input
                type="radio"
                name="position"
                value={position.value}
                defaultChecked={index === 0}
              />
              {position.label}
            </label>
          ))}
        </div>
        <FieldError id="position-error" error={errors.position} />
      </fieldset>
      <fieldset className="lu-fieldset" aria-describedby="weekdays-error">
        <legend>Kada možete</legend>
        <div className="lu-chips" style={{ "--chips": Math.min(days.length, 3) } as CSSProperties}>
          {days.map((day) => (
            <label key={day.weekday} className="lu-chip">
              <input type="checkbox" name="weekday" value={day.weekday} defaultChecked />
              {day.label}
            </label>
          ))}
        </div>
        <FieldError id="weekdays-error" error={errors.weekdays} />
      </fieldset>
      <label className="lu-check">
        <input type="checkbox" name="consent" aria-describedby="consent-error" />
        Slažem se da moj broj telefona, ocene i komentari budu vidljivi menadžeru i kapitenima ovog
        balona.
      </label>
      <FieldError id="consent-error" error={errors.consent} />
      <div className="lu-phone__bottom">
        <FormError error={state.error} />
        <Button type="submit" variant="primary" size="l" block disabled={pending}>
          Prijavite se
        </Button>
      </div>
    </form>
  );
}
