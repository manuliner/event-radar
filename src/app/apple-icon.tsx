import { ImageResponse } from "next/og";
import { SITE_CANVAS, SITE_SIGNAL } from "@/lib/site-metadata";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: SITE_CANVAS,
        }}
      >
        {[1, 0.7, 0.42].map((scale) => (
          <div
            key={scale}
            style={{
              position: "absolute",
              width: 148 * scale,
              height: 148 * scale,
              borderRadius: 148,
              border: `3px solid ${SITE_SIGNAL}`,
              opacity: 0.55,
              display: "flex",
            }}
          />
        ))}
        <div
          style={{
            width: 18,
            height: 18,
            borderRadius: 18,
            background: SITE_SIGNAL,
            display: "flex",
          }}
        />
      </div>
    ),
    { ...size },
  );
}
