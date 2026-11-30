import { NOUN, count, pluralForm } from "./plural";

describe("Serbian plural forms", () => {
  it("picks one, few or many by the last digits", () => {
    expect([1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 101, 112].map(pluralForm)).toEqual([
      "one",
      "few",
      "few",
      "many",
      "many",
      "many",
      "many",
      "one",
      "few",
      "many",
      "one",
      "many",
    ]);
  });

  it("formats a count with the right noun form", () => {
    const ekipa = ["ekipa", "ekipe", "ekipa"] as const;
    expect(count(1, ekipa)).toBe("1 ekipa");
    expect(count(4, ekipa)).toBe("4 ekipe");
    expect(count(18, ekipa)).toBe("18 ekipa");
    expect(count(3, ["liga", "lige", "liga"])).toBe("3 lige");
    expect(count(9, ["golman", "golmana", "golmana"])).toBe("9 golmana");
  });

  it("has the venue vocabulary", () => {
    expect(count(3, NOUN.court)).toBe("3 terena");
    expect(count(21, NOUN.court)).toBe("21 teren");
  });
});
