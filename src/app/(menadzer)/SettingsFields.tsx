"use client";

import { useState } from "react";
import type { Weekday } from "@/domain/time/calendar";
import { weekdayName, weekdayShort } from "@/domain/time/calendar";
import { Button } from "@/ui/Button";
import { SelectField, TextField } from "@/ui/primitives";

const WEEK: Weekday[] = [1, 2, 3, 4, 5, 6, 7];

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Court names; the order is the court number. */
export function CourtFields({ initial }: { initial: string[] }) {
  const [courts, setCourts] = useState(initial.length ? initial : ["Teren 1"]);
  return (
    <div className="lu-stack">
      <div className="lu-form-grid">
        {courts.map((name, index) => (
          <div key={index} className="lu-stack">
            <TextField
              id={`court-${index}`}
              label={`Teren ${index + 1}`}
              name="court"
              value={name}
              onChange={(event) =>
                setCourts((list) =>
                  list.map((item, i) => (i === index ? event.target.value : item)),
                )
              }
              required
            />
            {courts.length > 1 && (
              <button
                type="button"
                className="lu-link-button"
                onClick={() => setCourts((list) => list.filter((_, i) => i !== index))}
              >
                Ukloni teren {index + 1}
              </button>
            )}
          </div>
        ))}
      </div>
      {courts.length < 12 && (
        <div>
          <Button onClick={() => setCourts((list) => [...list, `Teren ${list.length + 1}`])}>
            Dodaj teren
          </Button>
        </div>
      )}
    </div>
  );
}

export function SlotFields({
  weekdays,
  firstTime,
  lastTime,
  matchMinutes,
}: {
  weekdays: readonly Weekday[];
  firstTime: string;
  lastTime: string;
  matchMinutes: number;
}) {
  return (
    <div className="lu-stack">
      <fieldset className="lu-fieldset">
        <legend>Dani</legend>
        <div className="lu-chips lu-chips--wrap">
          {WEEK.map((day) => (
            <label key={day} className="lu-chip lu-chip--strong">
              <input
                type="checkbox"
                name="weekday"
                value={day}
                defaultChecked={weekdays.includes(day)}
                aria-label={weekdayName(day)}
              />
              {capitalized(weekdayShort(day))}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="lu-form-grid">
        <TextField
          label="Prvi termin"
          name="firstTime"
          type="time"
          step={900}
          defaultValue={firstTime}
          required
        />
        <TextField
          label="Poslednji termin"
          name="lastTime"
          type="time"
          step={900}
          defaultValue={lastTime}
          required
        />
        <SelectField label="Trajanje meča" name="matchMinutes" defaultValue={String(matchMinutes)}>
          {[45, 60, 75, 90, 120].map((minutes) => (
            <option key={minutes} value={minutes}>
              {minutes} min
            </option>
          ))}
        </SelectField>
      </div>
    </div>
  );
}

export function WeekdaySelect({
  label,
  name,
  value,
}: {
  label: string;
  name: string;
  value: Weekday;
}) {
  return (
    <SelectField label={label} name={name} defaultValue={String(value)}>
      {WEEK.map((day) => (
        <option key={day} value={day}>
          {weekdayName(day)}
        </option>
      ))}
    </SelectField>
  );
}
