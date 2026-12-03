import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { STORE_NAME } from "@/lib/config";

// The image shown when a link to the store is shared (social media, chat apps).
export const alt = `${STORE_NAME}: Arrive connected. Skip the roaming bill. Travel eSIMs for 170+ countries and territories`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const logo = await readFile(join(process.cwd(), "public/logo.png"));
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "linear-gradient(135deg, #f8f7f3 0%, #e3efea 100%)",
          color: "#14171c",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <img src={logoSrc} width={112} height={112} alt="" />
          <div style={{ fontSize: 40, fontWeight: 700 }}>{STORE_NAME}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div
            style={{ display: "flex", flexDirection: "column", fontSize: 76, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}
          >
            <div>Arrive connected.</div>
            <div>Skip the roaming bill.</div>
          </div>
          <div style={{ fontSize: 34, color: "#5d6470" }}>
            Travel eSIMs for 170+ countries and territories · Instant QR code delivery
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 28, color: "#0e5a4b", fontWeight: 600 }}>esim.alltripsconsidered.com</div>
      </div>
    ),
    size,
  );
}
