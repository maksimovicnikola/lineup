// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AvailabilityPicker } from "./AvailabilityPicker";

const grid = [
  { weekday: 2 as const, label: "Utorak", times: ["19:00", "20:00"] },
  { weekday: 3 as const, label: "Sreda", times: ["19:00", "20:00"] },
];

function selectedValues(container: HTMLElement) {
  return [...container.querySelectorAll<HTMLInputElement>('input[name="slot"]')].map(
    (i) => i.value,
  );
}

describe("AvailabilityPicker", () => {
  it("toggles slots and submits them as hidden fields", async () => {
    const { container } = render(<AvailabilityPicker grid={grid} selected={["2@20:00"]} />);
    const tue19 = screen.getByRole("button", { name: "Utorak 19:00" });
    const tue20 = screen.getByRole("button", { name: "Utorak 20:00" });
    expect(tue20).toHaveAttribute("aria-pressed", "true");
    expect(tue19).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(tue19);
    await userEvent.click(tue20);
    expect(tue19).toHaveAttribute("aria-pressed", "true");
    expect(tue20).toHaveAttribute("aria-pressed", "false");
    expect(selectedValues(container)).toEqual(["2@19:00"]);
  });

  it("groups times under each day heading", () => {
    render(<AvailabilityPicker grid={grid} selected={[]} />);
    expect(screen.getByRole("group", { name: "Sreda" })).toBeInTheDocument();
  });
});
