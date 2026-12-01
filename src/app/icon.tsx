import { ImageResponse } from "next/og";
import { AppMark } from "./_shared/app-mark";

/** The sizes a web app manifest needs; the manifest links them as `/icon/192` and `/icon/512`. */
export function generateImageMetadata() {
  return [192, 512].map((side) => ({
    id: String(side),
    size: { width: side, height: side },
    contentType: "image/png",
  }));
}

export default async function Icon({ id }: { id: Promise<string> }) {
  const side = Number(await id);
  return new ImageResponse(<AppMark side={side} />, { width: side, height: side });
}
