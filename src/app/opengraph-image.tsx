import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { SITE_NAME } from "@/lib/config";

// The image shown when a link to the store is shared (social media, chat apps).
// It matches the printed flyers: brand green, a white and gold headline, and
// the eSIM artwork.
export const alt = `${SITE_NAME}: Arrive connected. Skip the roaming bill. Travel eSIMs for 170+ countries and territories`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const png = (data: Buffer) =>
  `data:image/png;base64,${data.toString("base64")}`;

export default async function Image() {
  const [logo, art, bold, semibold] = await Promise.all([
    readFile(join(process.cwd(), "public/logo.png")).then(png),
    readFile(join(process.cwd(), "public/hero-esim.png")).then(png),
    readFile(join(process.cwd(), "src/assets/fonts/Inter-Bold.otf")),
    readFile(join(process.cwd(), "src/assets/fonts/Inter-SemiBold.otf")),
  ]);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: "linear-gradient(135deg, #0e5a4b 0%, #0a4739 100%)",
        color: "#ffffff",
        fontFamily: "Inter",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 0 60px 72px",
          width: 820,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              display: "flex",
              width: 96,
              height: 96,
              borderRadius: 48,
              background: "#ffffff",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {/* The airplane sits outside the logo's badge, so the logo is about 77% of the circle. */}
            <img src={logo} width={74} height={74} alt="" />
          </div>
          <div style={{ fontSize: 34, fontWeight: 600 }}>{SITE_NAME}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: 66,
              fontWeight: 700,
              lineHeight: 1.05,
              letterSpacing: -2,
            }}
          >
            <div>Arrive connected.</div>
            <div style={{ color: "#e9a83a" }}>Skip the roaming bill.</div>
          </div>
          <div
            style={{
              fontSize: 32,
              fontWeight: 600,
              color: "#d7e7e1",
              lineHeight: 1.3,
            }}
          >
            Travel eSIMs for 170+ countries and territories. QR code delivered
            instantly.
          </div>
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 28,
            fontWeight: 600,
            color: "#ffffff",
          }}
        >
          esim.alltripsconsidered.com
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          paddingRight: 56,
        }}
      >
        <img src={art} width={320} height={320} alt="" />
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: "Inter", data: bold, weight: 700, style: "normal" },
        { name: "Inter", data: semibold, weight: 600, style: "normal" },
      ],
    },
  );
}
