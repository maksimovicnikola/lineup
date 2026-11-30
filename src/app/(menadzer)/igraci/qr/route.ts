import QRCode from "qrcode";
import { signupLink } from "@/application/players";
import { requireManager } from "@/server/deps";

export async function GET() {
  const { deps, venueId } = await requireManager();
  const venue = await deps.repos.venues.get(venueId);
  if (!venue) return new Response("Balon nije pronađen.", { status: 404 });
  const png = await QRCode.toBuffer(signupLink(deps, venue.slug), { width: 1024, margin: 2 });
  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `inline; filename="lineup-prijava-${venue.slug}.png"`,
      "Cache-Control": "private, no-store",
    },
  });
}
