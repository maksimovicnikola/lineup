import { DEFAULT_SETTINGS } from "../venue/venue-settings";
import { availabilityGrid, availabilityKeys, parseSlotId, slotId, type SlotRef } from "./slots";

describe("slots", () => {
  const slot: SlotRef = { date: "2026-12-08", time: "21:00", courtId: "court-2" };

  it("turns a slot into an id and back, for form values and keys", () => {
    expect(slotId(slot)).toBe("2026-12-08T21:00#court-2");
    expect(parseSlotId(slotId(slot))).toEqual(slot);
  });

  it("rejects ids that are not a slot", () => {
    expect(parseSlotId("")).toBeNull();
    expect(parseSlotId("2026-12-08|21:00|court-2")).toBeNull();
    expect(parseSlotId("2026-13-08T21:00#court-2")).toBeNull();
    expect(parseSlotId("2026-12-08T25:00#court-2")).toBeNull();
    expect(parseSlotId("2026-12-08T21:00#")).toBeNull();
  });

  it("lists the availability grid by weekday, Monday first", () => {
    const grid = availabilityGrid({ ...DEFAULT_SETTINGS, weekdays: [4, 2] });
    expect(grid.map((day) => day.weekday)).toEqual([2, 4]);
    expect(grid[0]?.times).toEqual(["19:00", "20:00", "21:00", "22:00"]);
  });

  it("lists every availability key of the week in grid order", () => {
    const settings = { ...DEFAULT_SETTINGS, weekdays: [4, 2] as const, lastTime: "20:00" };
    expect(availabilityKeys(settings)).toEqual(["2@19:00", "2@20:00", "4@19:00", "4@20:00"]);
  });
});
