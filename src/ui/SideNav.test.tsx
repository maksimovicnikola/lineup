// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SideNav } from "./SideNav";

const nav = vi.hoisted(() => ({ pathname: "/kolo" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

const footer = <span>Balon Liman</span>;

describe("SideNav", () => {
  beforeEach(() => {
    nav.pathname = "/kolo";
  });

  it("marks the current section and lists every manager screen", () => {
    render(<SideNav footer={footer} />);
    expect(screen.getByRole("link", { name: "Kolo" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Pregled" })).not.toHaveAttribute("aria-current");
    expect(screen.getAllByRole("link")).toHaveLength(10);
    expect(screen.getByText("Balon Liman")).toBeInTheDocument();
  });

  it("opens the menu on narrow screens and closes it on the next page", async () => {
    const { rerender } = render(<SideNav footer={footer} />);
    const toggle = screen.getByRole("button", { name: "Meni" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    nav.pathname = "/lige";
    rerender(<SideNav footer={footer} />);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });
});
