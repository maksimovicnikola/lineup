import type { CSSProperties } from "react";
import { weekdayName, weekdayShort, type Weekday } from "@/domain/time/calendar";

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * Weekday checkboxes, posted as repeated "weekday" fields. Phone screens show full names in
 * up to three columns, as in the wireframes; `compact` forms show short names that wrap.
 */
export function WeekdayChips({
  days,
  checked,
  compact,
}: {
  days: readonly Weekday[];
  checked: readonly Weekday[];
  compact?: boolean;
}) {
  return (
    <div
      className={compact ? "lu-chips lu-chips--wrap" : "lu-chips"}
      style={compact ? undefined : ({ "--chips": Math.min(days.length, 3) } as CSSProperties)}
    >
      {days.map((day) => (
        <label key={day} className={compact ? "lu-chip lu-chip--strong" : "lu-chip"}>
          <input
            type="checkbox"
            name="weekday"
            value={day}
            defaultChecked={checked.includes(day)}
            aria-label={compact ? weekdayName(day) : undefined}
          />
          {compact ? capitalized(weekdayShort(day)) : weekdayName(day)}
        </label>
      ))}
    </div>
  );
}
