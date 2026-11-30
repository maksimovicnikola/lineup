import { createHmac, timingSafeEqual } from "node:crypto";
import type { LinkSubject, LinkTokens } from "@/application/ports";

const KIND_CODE = { captain: "c", player: "p" } as const;
const CODE_KIND: Record<string, LinkSubject["kind"]> = { c: "captain", p: "player" };
const ID = /^[0-9a-zA-Z-]{1,64}$/;

/**
 * Personal links carry "kind.id.version.signature". The version lives on the team or player, so
 * "Novi link" bumps it and every older link fails verification.
 */
export class HmacLinkTokens implements LinkTokens {
  constructor(private readonly secret: string) {
    if (secret.length < 32) throw new Error("LINK_SECRET mora imati bar 32 znaka.");
  }

  private signature(payload: string): Buffer {
    return createHmac("sha256", this.secret).update(payload).digest().subarray(0, 16);
  }

  sign(subject: LinkSubject): string {
    const payload = `${KIND_CODE[subject.kind]}.${subject.id}.${subject.version}`;
    return `${payload}.${this.signature(payload).toString("base64url")}`;
  }

  verify(token: string): LinkSubject | null {
    const parts = token.split(".");
    if (parts.length !== 4) return null;
    const [code, id, version, signature] = parts as [string, string, string, string];
    const kind = CODE_KIND[code];
    const number = Number(version);
    if (!kind || !ID.test(id) || !Number.isInteger(number) || number < 1) return null;
    const expected = this.signature(`${code}.${id}.${version}`);
    const given = Buffer.from(signature, "base64url");
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
    return { kind, id, version: number };
  }
}
