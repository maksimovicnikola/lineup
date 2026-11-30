"use client";

import { useState, type CSSProperties } from "react";
import { availabilityKey } from "@/domain/scheduling/slots";
import type { Weekday } from "@/domain/time/calendar";

type Day = { weekday: Weekday; label: string; times: string[] };

/** Day × time toggles; the selection is posted as repeated "slot" fields. */
export function AvailabilityPicker({ grid, selected }: { grid: Day[]; selected: string[] }) {
  const [chosen, setChosen] = useState(() => new Set(selected));
  const toggle = (key: string) =>
    setChosen((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className="lu-stack">
      {grid.map((day) => (
        <div
          key={day.weekday}
          role="group"
          aria-labelledby={`day-${day.weekday}`}
          className="lu-stack"
        >
          <h2 id={`day-${day.weekday}`} className="lu-strong">
            {day.label}
          </h2>
          <div
            className="lu-chips"
            style={{ "--chips": Math.min(day.times.length, 4) } as CSSProperties}
          >
            {day.times.map((time) => {
              const key = availabilityKey(day.weekday, time);
              return (
                <button
                  key={key}
                  type="button"
                  className="lu-chip lu-chip--time"
                  aria-pressed={chosen.has(key)}
                  aria-label={`${day.label} ${time}`}
                  onClick={() => toggle(key)}
                >
                  {time}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {grid.flatMap((day) =>
        day.times
          .map((time) => availabilityKey(day.weekday, time))
          .filter((key) => chosen.has(key))
          .map((key) => <input key={key} type="hidden" name="slot" value={key} />),
      )}
    </div>
  );
}
