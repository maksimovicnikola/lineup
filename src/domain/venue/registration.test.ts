import { slugCandidates, validateRegistration, venueSlug } from "./registration";

describe("venue registration", () => {
  it("cleans the input and checks every field", () => {
    expect(
      validateRegistration({
        venueName: "  Balon   Liman ",
        city: " Novi Sad ",
        email: " Menadzer@Balon.RS ",
        password: "dugacka-lozinka",
      }),
    ).toEqual({
      ok: true,
      value: {
        venueName: "Balon Liman",
        city: "Novi Sad",
        email: "menadzer@balon.rs",
        password: "dugacka-lozinka",
      },
    });
    expect(
      validateRegistration({ venueName: "B", city: "", email: "menadzer", password: "kratka" }),
    ).toEqual({
      ok: false,
      errors: {
        venueName: "Upišite naziv balona, od 2 do 80 znakova.",
        city: "Upišite grad.",
        email: "Upišite e-poštu, npr. menadzer@balon.rs.",
        password: "Lozinka mora imati bar 8 znakova.",
      },
    });
  });

  it("makes a link-safe slug from Latin or Cyrillic names", () => {
    expect(venueSlug("Balon Liman")).toBe("balon-liman");
    expect(venueSlug("Балон Лиман")).toBe("balon-liman");
    expect(venueSlug("Sportski centar Đurđevo, Čenej & Žabalj")).toBe(
      "sportski-centar-djurdjevo-cenej-zabalj",
    );
    expect(venueSlug("Њ")).toBe("balon-nj");
    expect(venueSlug("!!!")).toBe("balon");
    expect(venueSlug("a".repeat(100))).toHaveLength(60);
    expect(venueSlug(`${"a".repeat(59)} b`)).toBe("a".repeat(59));
  });

  it("offers numbered slugs when the name is taken", () => {
    expect(slugCandidates("Balon Liman", 3)).toEqual([
      "balon-liman",
      "balon-liman-2",
      "balon-liman-3",
    ]);
  });
});
