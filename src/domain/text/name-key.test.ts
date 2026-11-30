import { nameKey } from "./name-key";

describe("name key", () => {
  it("ignores case and surrounding spaces, with Serbian letters", () => {
    expect(nameKey("  ČUKARIČKI Đeneral ")).toBe("čukarički đeneral");
    expect(nameKey("Liga A")).toBe(nameKey("liga a"));
  });
});
