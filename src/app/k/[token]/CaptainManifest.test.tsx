// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { CaptainManifest } from "./CaptainManifest";

vi.mock("next/navigation", () => ({ useParams: () => ({ token: "c.tim.1.potpis" }) }));

const manifestLink = () => document.head.querySelector("link[rel=manifest]");

describe("CaptainManifest", () => {
  it("links the personal manifest from <head> while a captain page is open", () => {
    const { unmount } = render(<CaptainManifest />);
    expect(manifestLink()).toHaveAttribute("href", "/k/c.tim.1.potpis/manifest.webmanifest");
    unmount();
    expect(manifestLink()).toBeNull();
  });
});
