import { formatPhone, lastDigits, normalizePhone } from "./phone";

describe("phone", () => {
  it.each([
    ["064 123 4567", "+381641234567"],
    ["0641234567", "+381641234567"],
    ["+381 64 123 4567", "+381641234567"],
    ["00381641234567", "+381641234567"],
    ["063/555-1212", "+381635551212"],
    ["065 777 889", "+38165777889"],
  ])("normalizes %s to E.164", (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it.each(["", "123", "011 123 4567x", "+44 20 7946 0958"])("rejects %s", (input) => {
    expect(normalizePhone(input)).toBeNull();
  });

  it("formats an E.164 number the way it is written locally", () => {
    expect(formatPhone("+381641234567")).toBe("064 123 4567");
    expect(formatPhone("+38165777889")).toBe("065 777 889");
  });

  it("returns the last digits used to confirm a late cancellation", () => {
    expect(lastDigits("+381641234567", 3)).toBe("567");
  });
});
