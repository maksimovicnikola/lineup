import { sameSlot } from "@/domain/scheduling/slots";
import { alternativesFor } from "./captain";
import { NotFoundError } from "./errors";
import { publicFreeSlots, releaseSlot, rentSlot, savePublicSlots, slotsPage } from "./free-slots";
import { moveMatch } from "./rounds";
import { addCourts, addLeague, openBoard, sendRound } from "./testing/fixtures";
import { createTestContext } from "./testing/in-memory";

async function publicVenue(courts: number) {
  const ctx = createTestContext();
  const [court] = await addCourts(ctx, courts);
  await savePublicSlots(ctx.deps, ctx.venue.id, { enabled: true, phone: "064 111 2233" });
  return { ctx, court: court! };
}

describe("free slots", () => {
  it("shows the free slots of the coming days once the venue turns the page on", async () => {
    const ctx = createTestContext();
    await addCourts(ctx, 2);
    await expect(publicFreeSlots(ctx.deps, "balon-liman")).rejects.toThrow(NotFoundError);

    await savePublicSlots(ctx.deps, ctx.venue.id, { enabled: true, phone: "064 111 2233" });
    const page = await publicFreeSlots(ctx.deps, "balon-liman");
    expect(page.days.map((day) => day.date)).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
    expect(page.days[0]!.times.map((slot) => `${slot.time}:${slot.courts}`)).toEqual([
      "19:00:2",
      "20:00:2",
      "21:00:2",
      "22:00:2",
    ]);
    expect(page.days[0]!.times[0]!.delivery.text).toBe(
      "Zdravo! Na vašoj strani slobodnih termina vidim termin u utorak, 1. dec u 19:00. Da li je još slobodan?",
    );
    expect(ctx.channel.prepared[0]).toMatchObject({
      kind: "slot_inquiry",
      recipient: { name: "Balon Liman", phone: "+381641112233" },
    });

    await ctx.deps.repos.venues.update(ctx.venue.id, { setupCompleted: false });
    await expect(publicFreeSlots(ctx.deps, "balon-liman")).rejects.toThrow(NotFoundError);
  });

  it("takes a rented slot off the public page and away from league matches", async () => {
    const { ctx, court } = await publicVenue(1);
    const slot = { date: "2026-12-01", time: "19:00", courtId: court.id };
    const rental = await rentSlot(ctx.deps, ctx.venue.id, {
      slot,
      note: "  Rekreativci,   Marko ",
    });
    expect(rental.note).toBe("Rekreativci, Marko");
    await expect(rentSlot(ctx.deps, ctx.venue.id, { slot, note: "" })).rejects.toThrow(
      "Termin je već iznajmljen.",
    );
    const times = async () =>
      (await publicFreeSlots(ctx.deps, "balon-liman")).days[0]!.times.map((free) => free.time);
    expect(await times()).toEqual(["20:00", "21:00", "22:00"]);

    const { league } = await addLeague(ctx, { teams: 2, startDate: "2026-11-30" });
    const board = await openBoard(ctx, { leagueId: league.id });
    const match = board.matches[0]!;
    expect(sameSlot(match.slot!, slot)).toBe(false);
    expect(board.days[0]!.rows[0]!.cells[0]).toMatchObject({
      kind: "rented",
      note: "Rekreativci, Marko",
    });
    await expect(moveMatch(ctx.deps, ctx.venue.id, { matchId: match.id, slot })).rejects.toThrow(
      "Termin je iznajmljen.",
    );

    const manager = await slotsPage(ctx.deps, ctx.venue.id);
    const cells = manager.days.flatMap((day) => day.cells);
    expect(cells.filter((cell) => cell.kind === "rented")).toHaveLength(1);
    expect(cells.filter((cell) => cell.kind === "league")).toEqual([
      expect.objectContaining({ leagueName: "Liga A", courtName: "Teren 1" }),
    ]);
    expect(manager.freeCount).toBe(10);
    expect(manager.publicUrl).toBe("https://lineup.test/slobodni/balon-liman");

    await releaseSlot(ctx.deps, ctx.venue.id, rental.id);
    expect(await times()).toContain("19:00");
  });

  it("does not offer a rented slot to captains looking for another slot", async () => {
    const ctx = createTestContext(new Date("2026-12-01T09:00:00Z"));
    await addCourts(ctx, 1);
    const { league } = await addLeague(ctx, { teams: 2 });
    await sendRound(ctx, league.id);
    const match = ctx.db.matches[0]!;
    const token = ctx.deps.tokens.sign({ kind: "captain", id: match.homeTeamId, version: 1 });
    const before = (await alternativesFor(ctx.deps, token, match.id)).slots;
    const rented = before[0]!;
    await rentSlot(ctx.deps, ctx.venue.id, { slot: rented, note: "" });

    const after = (await alternativesFor(ctx.deps, token, match.id)).slots;
    expect(after).toHaveLength(before.length - 1);
    expect(after.some((slot) => sameSlot(slot, rented))).toBe(false);
  });

  it("refuses slots that a league match holds, that started or that the venue does not have", async () => {
    const { ctx, court } = await publicVenue(1);
    const { league } = await addLeague(ctx, { teams: 2, startDate: "2026-11-30" });
    const { slot } = (await openBoard(ctx, { leagueId: league.id })).matches[0]!;
    const rent = (date: string, time: string) =>
      rentSlot(ctx.deps, ctx.venue.id, { slot: { date, time, courtId: court.id }, note: "" });

    await expect(rent(slot!.date, slot!.time)).rejects.toThrow("U tom terminu je ligaški meč.");
    await expect(rent("2026-11-24", "19:00")).rejects.toThrow("Termin je već počeo.");
    await expect(rent("2026-11-30", "19:00")).rejects.toThrow("ne postoji u rasporedu balona");
    await expect(rent("2026-12-01", "19:30")).rejects.toThrow("ne postoji u rasporedu balona");
    await expect(
      rentSlot(ctx.deps, ctx.venue.id, {
        slot: { date: "2026-12-02", time: "19:00", courtId: court.id },
        note: "x".repeat(81),
      }),
    ).rejects.toThrow("najviše 80 znakova");
  });

  it("needs the venue's Viber number for the public page", async () => {
    const ctx = createTestContext();
    const save = (enabled: boolean, phone: string) =>
      savePublicSlots(ctx.deps, ctx.venue.id, { enabled, phone });
    await expect(save(true, "")).rejects.toThrow("upišite Viber broj");
    await expect(save(false, "123")).rejects.toThrow("Upišite Viber broj balona");
    expect(await save(false, "064 111 2233")).toMatchObject({
      publicSlots: false,
      contactPhone: "+381641112233",
    });
    expect((await slotsPage(ctx.deps, ctx.venue.id)).contactPhone).toBe("064 111 2233");
  });
});
