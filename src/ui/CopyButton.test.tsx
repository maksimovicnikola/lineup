// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as browser from "./browser";
import { CopyButton, RegenerateLinkButton } from "./CopyButton";

describe("CopyButton", () => {
  it("copies the value and says so", async () => {
    const copy = vi.spyOn(browser, "copyText").mockResolvedValue(true);
    render(<CopyButton value="https://lineup.test/k/abc" label="Kopiraj link" />);

    await userEvent.click(screen.getByRole("button", { name: "Kopiraj link" }));

    expect(copy).toHaveBeenCalledWith("https://lineup.test/k/abc");
    expect(await screen.findByRole("status")).toHaveTextContent("Kopirano");
  });

  it("shows the value when the clipboard is not available", async () => {
    vi.spyOn(browser, "copyText").mockResolvedValue(false);
    render(<CopyButton value="https://lineup.test/k/abc" label="Kopiraj link" />);

    await userEvent.click(screen.getByRole("button", { name: "Kopiraj link" }));

    expect(await screen.findByRole("status")).toHaveTextContent("https://lineup.test/k/abc");
  });
});

describe("RegenerateLinkButton", () => {
  it("asks first, then copies the new link", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const copy = vi.spyOn(browser, "copyText").mockResolvedValue(true);
    const action = vi.fn().mockResolvedValue({ ok: true, data: "https://lineup.test/k/new" });
    render(<RegenerateLinkButton action={action} />);

    await userEvent.click(screen.getByRole("button", { name: "Novi link" }));

    expect(action).toHaveBeenCalledOnce();
    expect(copy).toHaveBeenCalledWith("https://lineup.test/k/new");
    expect(await screen.findByRole("status")).toHaveTextContent("Novi link je kopiran");
  });

  it("does nothing when the manager cancels", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const action = vi.fn();
    render(<RegenerateLinkButton action={action} />);

    await userEvent.click(screen.getByRole("button", { name: "Novi link" }));

    expect(action).not.toHaveBeenCalled();
  });
});
