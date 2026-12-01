// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { InstallApp } from "./InstallApp";

const INSTALL = { name: "Dodaj na početni ekran" };

function offerInstall() {
  const offer = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
    prompt: vi.fn(async () => undefined),
  });
  act(() => {
    window.dispatchEvent(offer);
  });
  return offer;
}

describe("InstallApp", () => {
  it("explains the steps when the browser offers no install prompt", () => {
    render(<InstallApp />);
    expect(screen.getByText("Dodajte LineUp na početni ekran")).toBeInTheDocument();
    expect(screen.getByText(/u Safariju dodirnite Podeli/)).toBeInTheDocument();
    expect(screen.queryByRole("button", INSTALL)).not.toBeInTheDocument();
  });

  it("opens the browser's install prompt with one tap", async () => {
    render(<InstallApp />);
    const offer = offerInstall();
    expect(offer.defaultPrevented).toBe(true);
    await userEvent.click(screen.getByText("Dodajte LineUp na početni ekran"));
    await userEvent.click(screen.getByRole("button", INSTALL));
    expect(offer.prompt).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", INSTALL)).not.toBeInTheDocument();
  });

  it("disappears once the app is installed", () => {
    const { container } = render(<InstallApp />);
    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });
    expect(container).toBeEmptyDOMElement();
  });
});
