import { buttonClass } from "./Button";

describe("buttonClass", () => {
  it("maps the Reflektor variants and sizes", () => {
    expect(buttonClass({})).toBe("rf-btn rf-btn--secondary");
    expect(buttonClass({ variant: "primary", size: "l", block: true })).toBe(
      "rf-btn rf-btn--primary rf-btn--l rf-btn--block",
    );
  });

  it("gives row actions the compact size, filled or outlined", () => {
    expect(buttonClass({ variant: "item" })).toBe("rf-item__action");
    expect(buttonClass({ variant: "item-secondary" })).toBe(
      "rf-item__action lu-item-action--secondary",
    );
  });
});
