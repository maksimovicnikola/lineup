"use client";

import { useState } from "react";
import { weekdayName, WEEKDAYS, type Weekday } from "@/domain/time/calendar";
import { MAX_COURTS } from "@/domain/venue/courts";
import { Button } from "@/ui/Button";
import { SelectField, TextField } from "@/ui/primitives";
import { WeekdayChips } from "@/ui/WeekdayChips";

const MATCH_MINUTES = [45, 60, 75, 90, 120];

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
      {courts.length < MAX_COURTS && (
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
        <WeekdayChips days={WEEKDAYS} checked={weekdays} compact />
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
          {MATCH_MINUTES.map((minutes) => (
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
      {WEEKDAYS.map((day) => (
        <option key={day} value={day}>
          {weekdayName(day)}
        </option>
      ))}
    </SelectField>
  );
}
