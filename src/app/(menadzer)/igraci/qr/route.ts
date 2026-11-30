import QRCode from "qrcode";
import { signupTarget } from "@/application/players";
import { requireManager } from "@/server/auth";

export async function GET() {
  const { deps, venueId } = await requireManager();
  const { link, slug } = await signupTarget(deps, venueId);
  const png = await QRCode.toBuffer(link, { width: 1024, margin: 2 });
  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `inline; filename="lineup-prijava-${slug}.png"`,
      "Cache-Control": "private, no-store",
    },
  });
}
