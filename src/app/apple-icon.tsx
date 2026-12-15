import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Square corners: iOS rounds them itself.
export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        alignItems: "flex-end",
        justifyContent: "center",
        gap: 14,
        paddingBottom: 36,
        background: "#0b6e54",
      }}
    >
      {[44, 76, 108].map((h) => (
        <div key={h} style={{ width: 28, height: h, borderRadius: 6, background: "#fff" }} />
      ))}
    </div>,
    size,
  );
}
