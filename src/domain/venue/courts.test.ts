import { MAX_COURTS, validateCourtNames } from "./courts";

describe("court names", () => {
  it("keeps the trimmed names in order and drops empty ones", () => {
    expect(validateCourtNames([" Teren 1 ", "", "Mali"])).toEqual({
      ok: true,
      value: ["Teren 1", "Mali"],
    });
  });

  it("needs at least one court", () => {
    expect(validateCourtNames([" "])).toEqual({ ok: false, error: "Dodajte bar jedan teren." });
  });

  it("allows at most twelve courts", () => {
    const names = Array.from({ length: MAX_COURTS + 1 }, (_, index) => `Teren ${index + 1}`);
    expect(validateCourtNames(names)).toEqual({
      ok: false,
      error: "Balon može imati najviše 12 terena.",
    });
  });

  it("rejects names that differ only in case", () => {
    expect(validateCourtNames(["Teren 1", "teren 1"])).toEqual({
      ok: false,
      error: "Tereni moraju imati različite nazive.",
    });
  });
});
