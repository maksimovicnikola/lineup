// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ChannelAction, ChannelButton } from "./ChannelButton";
import { copyText, openUrl } from "./browser";

vi.mock("./browser", () => ({ copyText: vi.fn(async () => true), openUrl: vi.fn() }));

const delivery = {
  url: "viber://chat?number=%2B381641112233",
  text: "Potvrdite do ponedeljka.",
  channelLabel: "Viber",
};

describe("ChannelButton", () => {
  it("copies the message and opens the chat", async () => {
    render(<ChannelButton delivery={delivery} label="Podseti na Viber" />);
    await userEvent.click(screen.getByRole("button", { name: "Podseti na Viber" }));
    expect(copyText).toHaveBeenCalledWith("Potvrdite do ponedeljka.");
    expect(openUrl).toHaveBeenCalledWith(delivery.url);
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Tekst je kopiran. Nalepite ga u Viber.",
    );
  });

  it("only opens the chat when there is no text", async () => {
    render(<ChannelButton delivery={{ ...delivery, text: "" }} label="Piši na Viber" />);
    await userEvent.click(screen.getByRole("button", { name: "Piši na Viber" }));
    expect(copyText).not.toHaveBeenCalled();
    expect(openUrl).toHaveBeenCalledWith(delivery.url);
  });
});

describe("ChannelAction", () => {
  it("runs the server action first, then delivers its message", async () => {
    const action = vi.fn(async () => ({ ok: true as const, data: delivery }));
    render(<ChannelAction action={action} label="Javi Rotkvariji na Viber" />);
    await userEvent.click(screen.getByRole("button", { name: "Javi Rotkvariji na Viber" }));
    await waitFor(() => expect(openUrl).toHaveBeenCalledWith(delivery.url));
    expect(action).toHaveBeenCalledOnce();
  });

  it("shows the error and opens nothing when the action fails", async () => {
    const action = vi.fn(async () => ({ ok: false as const, error: "Sve ekipe su potvrdile." }));
    render(<ChannelAction action={action} label="Podseti sve" />);
    await userEvent.click(screen.getByRole("button", { name: "Podseti sve" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Sve ekipe su potvrdile.");
    expect(openUrl).not.toHaveBeenCalled();
  });
});
