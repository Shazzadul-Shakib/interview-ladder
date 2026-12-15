import { ImageResponse } from "next/og";

import { DARK, iconSvg } from "@/lib/ladder-svg";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Square corners: iOS rounds them itself.
export default function AppleIcon() {
  const src = `data:image/svg+xml;base64,${Buffer.from(iconSvg({ rounded: false })).toString("base64")}`;
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: DARK.tile }}>
      <img src={src} width={180} height={180} alt="" />
    </div>,
    size,
  );
}
