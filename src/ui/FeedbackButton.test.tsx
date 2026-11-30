// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FeedbackButton } from "./FeedbackButton";

describe("FeedbackButton", () => {
  it("shows the note from the work it ran", async () => {
    render(
      <FeedbackButton className="rf-btn" run={async () => ({ note: "Kopirano." })}>
        Kopiraj
      </FeedbackButton>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Kopiraj" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Kopirano.");
  });

  it("shows an error as an alert and clears it when a retry succeeds", async () => {
    const run = vi
      .fn()
      .mockResolvedValueOnce({ error: "Termin je zauzet." })
      .mockResolvedValueOnce(null);
    render(
      <FeedbackButton className="rf-btn" run={run}>
        Pošalji
      </FeedbackButton>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Pošalji" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Termin je zauzet.");

    await userEvent.click(screen.getByRole("button", { name: "Pošalji" }));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });

  it("asks first and does nothing when the person cancels", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const run = vi.fn();
    render(
      <FeedbackButton className="rf-btn" run={run} confirm="Stari link prestaje da važi?">
        Novi link
      </FeedbackButton>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Novi link" }));
    expect(run).not.toHaveBeenCalled();
  });
});
