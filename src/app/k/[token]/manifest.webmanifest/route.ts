import type { MetadataRoute } from "next";
import { captainApp } from "@/application/captain";
import { NotFoundError } from "@/application/errors";
import { NIGHT } from "@/app/_shared/app-mark";
import { linkDeps } from "@/server/deps";

/** Opens the captain's personal link from the home screen, like an app. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/k/[token]/manifest.webmanifest">,
) {
  const { token } = await params;
  const app = await captainApp(await linkDeps(), token).catch((error: unknown) => {
    if (error instanceof NotFoundError) return null;
    throw error;
  });
  if (!app) return new Response(null, { status: 404 });
  const home = `/k/${token}`;
  const manifest: MetadataRoute.Manifest = {
    id: home,
    name: `LineUp · ${app.teamName}`,
    short_name: "LineUp",
    description: `Mečevi ekipe ${app.teamName} u balonu ${app.venueName}`,
    lang: "sr-Latn",
    start_url: home,
    scope: home,
    display: "standalone",
    background_color: NIGHT,
    theme_color: NIGHT,
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png" },
      { src: "/icon/512", sizes: "512x512", type: "image/png" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  return Response.json(manifest, {
    headers: {
      "Content-Type": "application/manifest+json",
      "Cache-Control": "private, no-store",
    },
  });
}
