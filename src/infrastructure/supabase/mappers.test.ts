import { DEFAULT_SETTINGS } from "@/domain/venue/venue-settings";
import type { Json, Tables } from "./database.types";
import { toEvent, toMatch, toVenue } from "./mappers";

const venueRow = (settings: NonNullable<Json>): Tables<"venues"> => ({
  id: "venue-1",
  name: "Balon Liman",
  city: "Novi Sad",
  slug: "balon-liman",
  settings,
  settings_saved_at: null,
  setup_completed: true,
  public_slots: false,
  contact_phone: null,
  created_at: "2026-11-30T10:00:00Z",
});

const matchRow = (patch: Partial<Tables<"matches">> = {}): Tables<"matches"> => ({
  id: "match-1",
  venue_id: "venue-1",
  league_id: "league-1",
  round_id: "round-1",
  home_team_id: "team-1",
  away_team_id: "team-2",
  slot_date: "2026-12-08",
  slot_time: "19:00",
  court_id: "court-1",
  status: "pending",
  confirmed_home: false,
  confirmed_away: false,
  proposed_date: null,
  proposed_time: null,
  proposed_court_id: null,
  proposed_by: null,
  cancelled_by: null,
  deposit_used: false,
  home_player_id: null,
  away_player_id: null,
  home_score: null,
  away_score: null,
  result_status: null,
  result_by: null,
  result_at: null,
  created_at: "2026-11-30T10:00:00Z",
  updated_at: "2026-11-30T10:00:00Z",
  ...patch,
});

const eventRow: Tables<"match_events"> = {
  id: "event-1",
  venue_id: "venue-1",
  match_id: "match-1",
  seq: 1,
  actor: "home",
  type: "match_confirmed_by_team",
  payload: { side: "home" },
  channel: "web",
  created_at: "2026-11-30T10:00:00Z",
};

describe("Supabase row mappers", () => {
  it("fills settings saved before a field existed with its default", () => {
    const venue = toVenue(venueRow({ matchMinutes: 90, weekdays: [5] }));

    expect(venue.settings).toEqual({ ...DEFAULT_SETTINGS, matchMinutes: 90, weekdays: [5] });
  });

  it("refuses stored settings of the wrong shape instead of passing them on", () => {
    expect(() => toVenue(venueRow({ matchMinutes: "90" }))).toThrow();
    expect(() => toVenue(venueRow({ weekdays: [8] }))).toThrow();
    expect(() => toVenue(venueRow(["Teren 1"]))).toThrow();
  });

  it("narrows the columns the database checks and refuses values the domain does not know", () => {
    expect(toMatch(matchRow({ status: "confirmed", proposed_by: "away" }))).toMatchObject({
      status: "confirmed",
      proposedBy: "away",
      cancelledBy: null,
    });
    expect(() => toMatch(matchRow({ status: "lost" }))).toThrow("status");
    expect(() => toMatch(matchRow({ cancelled_by: "referee" }))).toThrow("cancelled_by");
    const scored = {
      home_score: 3,
      away_score: 2,
      result_status: "reported",
      result_by: "home",
      result_at: "2026-12-08T20:15:00+00:00",
    };
    expect(toMatch(matchRow(scored)).result).toEqual({
      home: 3,
      away: 2,
      status: "reported",
      by: "home",
      at: "2026-12-08T20:15:00+00:00",
    });
    expect(toMatch(matchRow()).result).toBeNull();
    expect(() => toMatch(matchRow({ ...scored, result_by: "referee" }))).toThrow("result_by");
    expect(() => toEvent({ ...eventRow, actor: "referee" })).toThrow("actor");
  });

  it("reads an event payload only when it is an object", () => {
    expect(toEvent(eventRow).payload).toEqual({ side: "home" });
    expect(toEvent({ ...eventRow, payload: ["home"] }).payload).toEqual({});
  });
});
