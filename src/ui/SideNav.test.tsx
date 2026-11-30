// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { SideNav } from "./SideNav";

vi.mock("next/navigation", () => ({ usePathname: () => "/kolo" }));

describe("SideNav", () => {
  it("marks the current section and lists every manager screen", () => {
    render(<SideNav footer={<span>Balon Liman</span>} />);
    expect(screen.getByRole("link", { name: "Kolo" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Pregled" })).not.toHaveAttribute("aria-current");
    expect(screen.getAllByRole("link")).toHaveLength(7);
    expect(screen.getByText("Balon Liman")).toBeInTheDocument();
  });
});
