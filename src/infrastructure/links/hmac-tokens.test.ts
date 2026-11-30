import { HmacLinkTokens } from "./hmac-tokens";

const SECRET = "test-secret-with-at-least-32-characters!!";
const subject = {
  kind: "captain" as const,
  id: "6f1c1b7e-2f5d-4a35-9d1e-0c3f7a8b9d10",
  version: 3,
};

describe("HMAC link tokens", () => {
  it("round-trips a subject through a URL-safe token", () => {
    const tokens = new HmacLinkTokens(SECRET);
    const token = tokens.sign(subject);
    expect(token).toMatch(/^[A-Za-z0-9_.-]+$/);
    expect(tokens.verify(token)).toEqual(subject);
  });

  it("is deterministic so a copied link stays the same", () => {
    const tokens = new HmacLinkTokens(SECRET);
    expect(tokens.sign(subject)).toBe(tokens.sign(subject));
  });

  it("rejects tampered tokens and tokens signed with another secret", () => {
    const tokens = new HmacLinkTokens(SECRET);
    const token = tokens.sign(subject);
    expect(tokens.verify(token.replace(".3.", ".4."))).toBeNull();
    expect(tokens.verify(token.replace("c.", "p."))).toBeNull();
    expect(new HmacLinkTokens(`${SECRET}x`).verify(token)).toBeNull();
    expect(tokens.verify("garbage")).toBeNull();
    expect(tokens.verify("")).toBeNull();
  });

  it("refuses a short secret", () => {
    expect(() => new HmacLinkTokens("short")).toThrow("LINK_SECRET");
  });
});
