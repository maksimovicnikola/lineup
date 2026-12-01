import { getOverview } from "./overview";
import { openVenue } from "./registration";
import { createTestContext } from "./testing/in-memory";

describe("venue registration", () => {
  it("opens a venue that starts in the setup", async () => {
    const ctx = createTestContext();
    const venue = await openVenue(ctx.deps, "user-1", {
      name: "Balon Detelinara",
      city: "Novi Sad",
    });

    expect(venue).toMatchObject({
      name: "Balon Detelinara",
      city: "Novi Sad",
      slug: "balon-detelinara",
      setupCompleted: false,
    });
    expect(await ctx.deps.repos.venues.managedBy("user-1")).toEqual(venue);
    expect((await getOverview(ctx.deps, venue.id)).setupCompleted).toBe(false);
  });

  it("numbers the slug when another venue has the name", async () => {
    const ctx = createTestContext();
    const venue = await openVenue(ctx.deps, "user-2", { name: "Balon Liman", city: "Beograd" });
    expect(venue.slug).toBe("balon-liman-2");
  });

  it("keeps the venue when the same account signs up again", async () => {
    const ctx = createTestContext();
    const first = await openVenue(ctx.deps, "user-3", { name: "Balon Telep", city: "Novi Sad" });
    const second = await openVenue(ctx.deps, "user-3", { name: "Balon Klisa", city: "Novi Sad" });
    expect(second).toMatchObject({ id: first.id, name: "Balon Klisa", slug: "balon-telep" });
    expect(ctx.db.venues).toHaveLength(2);

    await ctx.deps.repos.venues.update(first.id, { setupCompleted: true });
    const third = await openVenue(ctx.deps, "user-3", { name: "Treći balon", city: "Beograd" });
    expect(third).toMatchObject({ id: first.id, name: "Balon Klisa" });
  });
});
