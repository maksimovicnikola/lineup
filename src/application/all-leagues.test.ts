import { availabilityKey, slotId } from "@/domain/scheduling/slots";
import { approveAndSendAll, openAllRounds } from "./all-leagues";
import { addCourts, addLeague } from "./testing/fixtures";
import { createTestContext } from "./testing/in-memory";

async function twoLeagues(options?: { stuckB?: boolean }) {
  const ctx = createTestContext(new Date("2026-12-01T09:00:00Z"));
  await addCourts(ctx);
  await addLeague(ctx, { name: "Liga A", teams: 6 });
  await addLeague(ctx, {
    name: "Liga B",
    teams: 2,
    availability: options?.stuckB
      ? (index) => [availabilityKey(index === 0 ? 2 : 3, "19:00")]
      : undefined,
  });
  return ctx;
}

describe("all leagues at once", () => {
  it("drafts the round of every league without two matches on one slot", async () => {
    const ctx = await twoLeagues();
    const { rows } = await openAllRounds(ctx.deps, ctx.venue.id);
    expect(rows.map((row) => [row.league.name, row.number, row.status, row.ready])).toEqual([
      ["Liga A", 1, "draft", true],
      ["Liga B", 1, "draft", true],
    ]);
    const slots = ctx.db.matches.map((match) => slotId(match.slot!));
    expect(new Set(slots).size).toBe(slots.length);
  });

  it("approves and sends every ready round with one group message", async () => {
    const ctx = await twoLeagues();
    await openAllRounds(ctx.deps, ctx.venue.id);
    const { delivery, sent, skipped } = await approveAndSendAll(ctx.deps, ctx.venue.id);
    expect(sent).toEqual(["Liga A", "Liga B"]);
    expect(skipped).toEqual([]);
    expect(delivery.text).toBe(
      "Kolo 1 (Liga A, Liga B) je otvoreno. Potvrdite svoj meč preko ličnog linka do " +
        "ponedeljka, 7. dec u 20:00. Hvala!",
    );
    expect(ctx.db.rounds.map((round) => round.status)).toEqual(["sent", "sent"]);
    expect(ctx.db.matches.every((match) => match.status === "pending")).toBe(true);
    expect(ctx.db.messages.at(-1)).toMatchObject({ kind: "group_announcement" });

    const next = await openAllRounds(ctx.deps, ctx.venue.id);
    expect(next.rows.map((row) => row.number)).toEqual([2, 1]);
  });

  it("leaves out a league whose round still has a match without a slot", async () => {
    const ctx = await twoLeagues({ stuckB: true });
    const { rows } = await openAllRounds(ctx.deps, ctx.venue.id);
    expect(rows[1]).toMatchObject({ withoutSlot: 1, ready: false });

    const result = await approveAndSendAll(ctx.deps, ctx.venue.id);
    expect(result.sent).toEqual(["Liga A"]);
    expect(result.skipped).toEqual(["Liga B"]);
    expect(result.delivery.text).toContain("Kolo 1 (Liga A)");
  });

  it("refuses when no round is ready", async () => {
    const ctx = createTestContext(new Date("2026-12-01T09:00:00Z"));
    await addCourts(ctx);
    await expect(approveAndSendAll(ctx.deps, ctx.venue.id)).rejects.toThrow(
      "Nijedno kolo nije spremno za slanje.",
    );
  });
});
