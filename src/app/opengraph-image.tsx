import { ImageResponse } from "next/og";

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
        background: "#0b0c0e",
        color: "#e9ebed",
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-end", gap: 24 }}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
          {[28, 48, 68].map((h) => (
            <div key={h} style={{ width: 18, height: h, borderRadius: 4, background: "#5fd3ac" }} />
          ))}
        </div>
        <div style={{ fontSize: 44 }}>{SITE_NAME}</div>
      </div>
      <div style={{ fontSize: 76, lineHeight: 1.15, maxWidth: 960 }}>{SITE_TAGLINE}</div>
      <div style={{ fontSize: 32, color: "#5fd3ac" }}>Basic · Mid · Advanced · FAANG</div>
    </div>,
    size,
  );
}
