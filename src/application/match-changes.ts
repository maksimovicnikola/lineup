import type { Actor, Deps, HistoryEvent, MatchRecord } from "./ports";

/** Who made a change and through which channel, for the match history. */
export type ChangeSource = { actor: Actor; channel: string };

export const BY_MANAGER: ChangeSource = { actor: "manager", channel: "app" };

export async function recordEvents(
  deps: Deps,
  venueId: string,
  events: readonly HistoryEvent[],
  source: ChangeSource,
): Promise<void> {
  if (events.length === 0) return;
  const at = deps.clock.now();
  await deps.repos.events.append(
    venueId,
    events.map((event) => ({ event, ...source, at })),
  );
}

/** Saves a match change and records its events in the match history. */
export async function saveChange(
  deps: Deps,
  match: MatchRecord,
  change: { match: Partial<MatchRecord>; events: readonly HistoryEvent[] },
  source: ChangeSource,
): Promise<MatchRecord> {
  const saved = await deps.repos.matches.save({ ...match, ...change.match });
  await recordEvents(deps, match.venueId, change.events, source);
  return saved;
}
