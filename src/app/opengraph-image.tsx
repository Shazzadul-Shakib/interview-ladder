import { ImageResponse } from "next/og";

import { artDataUrl } from "@/lib/ladder-svg";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";

export const alt = `${SITE_NAME}: ${SITE_TAGLINE}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        padding: 80,
        background: "#07100d",
        color: "#e9ebed",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
        <img src={artDataUrl()} width={141} height={97} alt="" />
        <div style={{ fontSize: 44 }}>{SITE_NAME}</div>
      </div>
      <div style={{ fontSize: 76, lineHeight: 1.15, maxWidth: 960 }}>{SITE_TAGLINE}</div>
      <div style={{ fontSize: 32, color: "#5fd3ac" }}>Basic · Mid · Advanced · FAANG</div>
    </div>,
    size,
  );
}
