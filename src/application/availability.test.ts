import { availabilityKeys } from "@/domain/scheduling/slots";
import { remindAvailability, remindAvailabilityAll } from "./availability";
import { addCourts, addLeague, openBoard } from "./testing/fixtures";
import { createTestContext } from "./testing/in-memory";

/** Wednesday before the lock of round 1 (Monday 30 Nov at 00:00); two teams have no availability. */
async function boardBeforeLock() {
  const ctx = createTestContext(new Date("2026-11-25T09:00:00Z"));
  await addCourts(ctx);
  const { league, teams } = await addLeague(ctx, {
    teams: 4,
    availability: (index) => (index < 2 ? [] : availabilityKeys(ctx.venue.settings)),
  });
  const board = await openBoard(ctx, { leagueId: league.id });
  return { ctx, teams, board };
}

describe("availability reminders", () => {
  it("lists the teams without availability on the round board", async () => {
    const { board } = await boardBeforeLock();
    expect(board.missingAvailability.map((team) => team.name)).toEqual([
      "Liga A ekipa 1",
      "Liga A ekipa 2",
    ]);
    expect(board.availabilityLock).toEqual({
      deadline: { date: "2026-11-30", time: "00:00" },
      passed: false,
    });
  });

  it("prepares a reminder for one captain with the lock, and logs it", async () => {
    const { ctx, teams, board } = await boardBeforeLock();
    const delivery = await remindAvailability(ctx.deps, ctx.venue.id, board.round.id, teams[0]!.id);
    expect(delivery.text).toContain(
      "Liga A ekipa 1: označite kada možete da igrate, do ponedeljka, 30. nov u 00:00.",
    );
    expect(delivery.text).toContain("https://lineup.test/k/captain:");
    expect(ctx.db.messages.at(-1)).toMatchObject({
      kind: "availability_reminder",
      recipientName: "Kapiten 1",
      matchId: null,
    });
    await expect(
      remindAvailability(ctx.deps, ctx.venue.id, board.round.id, teams[2]!.id),
    ).rejects.toThrow("Ekipa je već unela dostupnost.");
  });

  it("names every team without availability in one group reminder", async () => {
    const { ctx, board } = await boardBeforeLock();
    const delivery = await remindAvailabilityAll(ctx.deps, ctx.venue.id, board.round.id);
    expect(delivery.text).toBe(
      "Podsetnik: dostupnost još nisu unele ekipe Liga A ekipa 1, Liga A ekipa 2. " +
        "Označite kada možete da igrate preko svog ličnog linka do ponedeljka, 30. nov u 00:00; " +
        "bez toga ekipa ne dobija termin.",
    );

    ctx.clock.set(new Date("2026-12-01T09:00:00Z"));
    const late = await remindAvailabilityAll(ctx.deps, ctx.venue.id, board.round.id);
    expect(late.text).toContain("preko svog ličnog linka što pre;");
  });
});
