// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { addCourts, addLeague, openBoard } from "@/application/testing/fixtures";
import { createTestContext } from "@/application/testing/in-memory";
import { availabilityKey } from "@/domain/scheduling/slots";
import { postponeAction } from "../_actions/round";
import { RoundBoardView } from "./RoundBoardView";

vi.mock("../_actions/round", () => ({
  moveMatchAction: vi.fn(async () => ({ ok: true, data: [] })),
  postponeAction: vi.fn(async () => ({ ok: true, data: undefined })),
  swapAction: vi.fn(async () => ({ ok: true, data: undefined })),
}));

async function board(availability?: (index: number) => string[]) {
  const ctx = createTestContext();
  await addCourts(ctx);
  const { league } = await addLeague(ctx, { teams: 4, availability });
  return openBoard(ctx, { leagueId: league.id });
}

describe("RoundBoardView", () => {
  it("postpones the match that needs a decision", async () => {
    const tue19 = availabilityKey(2, "19:00");
    const wed19 = availabilityKey(3, "19:00");
    // Round 1 pairs team 1 with team 4, who share no slot.
    const withDecision = await board((index) =>
      index === 0 ? [tue19] : index === 3 ? [wed19] : [tue19, wed19],
    );
    render(<RoundBoardView board={withDecision} />);

    await userEvent.click(screen.getByRole("button", { name: /Prebaci u sledeće kolo/ }));
    await waitFor(() =>
      expect(postponeAction).toHaveBeenCalledWith(withDecision.decisions[0]!.match.id),
    );
  });

  it("postpones the selected match", async () => {
    const scheduled = await board();
    const match = scheduled.matches[0]!;
    render(<RoundBoardView board={scheduled} />);
    expect(screen.queryByRole("button", { name: /Prebaci u sledeće kolo/ })).toBeNull();

    await userEvent.click(
      screen.getByRole("button", { name: new RegExp(`${match.homeName} – ${match.awayName}`) }),
    );
    await userEvent.click(screen.getByRole("button", { name: /Prebaci u sledeće kolo/ }));
    await waitFor(() => expect(postponeAction).toHaveBeenCalledWith(match.id));
  });
});
