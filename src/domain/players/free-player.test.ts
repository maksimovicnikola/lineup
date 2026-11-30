import {
  playersForMatch,
  ratingSummary,
  validateRating,
  validateSignup,
  type FreePlayer,
  type Rating,
} from "./free-player";

const player = (overrides: Partial<FreePlayer>): FreePlayer => ({
  id: "p1",
  name: "Marko J.",
  phone: "+381641111111",
  position: "goalkeeper",
  weekdays: [2, 4],
  active: true,
  ...overrides,
});

const rating = (overrides: Partial<Rating>): Rating => ({
  id: "r",
  playerId: "p1",
  teamId: "t",
  teamName: "Adice",
  matchId: "m",
  score: 5,
  comment: null,
  hidden: false,
  createdAt: "2026-12-01T21:00:00.000Z",
  ...overrides,
});

describe("free players", () => {
  it("validates a signup and requires consent", () => {
    const result = validateSignup({
      name: " Marko J. ",
      phone: "064 111 1111",
      position: "goalkeeper",
      weekdays: [2],
      consent: false,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.consent).toBe("Potrebna je saglasnost.");

    const ok = validateSignup({
      name: "Marko J.",
      phone: "064 111 1111",
      position: "goalkeeper",
      weekdays: [2],
      consent: true,
    });
    expect(ok).toEqual({
      ok: true,
      value: { name: "Marko J.", phone: "+381641111111", position: "goalkeeper", weekdays: [2] },
    });
  });

  it("lists active players for the match day and requested position", () => {
    const players = [
      player({ id: "gk", position: "goalkeeper", weekdays: [2] }),
      player({ id: "both", position: "both", weekdays: [2] }),
      player({ id: "field", position: "field", weekdays: [2] }),
      player({ id: "wrongDay", weekdays: [3] }),
      player({ id: "inactive", active: false, weekdays: [2] }),
    ];
    const result = playersForMatch(players, "2026-12-08", "goalkeeper");
    expect(result.map((p) => p.id)).toEqual(["gk", "both"]);
  });

  it("summarizes ratings and hides moderated comments", () => {
    const summary = ratingSummary([
      rating({ id: "a", score: 5, comment: "Siguran na liniji." }),
      rating({ id: "b", score: 4, comment: "Neprimeren komentar", hidden: true }),
      rating({ id: "c", score: 5, comment: "" }),
    ]);
    expect(summary.count).toBe(3);
    expect(summary.average).toBeCloseTo(4.67, 2);
    expect(summary.visibleComments.map((r) => r.id)).toEqual(["a"]);
  });

  it("validates a rating score from 1 to 5", () => {
    expect(validateRating(0, "")).toBe("Izaberite ocenu od 1 do 5.");
    expect(validateRating(3, "x".repeat(501))).toBe("Komentar može imati najviše 500 znakova.");
    expect(validateRating(4, "Dobar")).toBeNull();
  });
});
