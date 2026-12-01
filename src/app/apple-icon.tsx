import { ImageResponse } from "next/og";
import { AppMark } from "./_shared/app-mark";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(<AppMark side={size.width} />, size);
}
