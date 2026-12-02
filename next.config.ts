import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Basic security headers on every response. frame-ancestors / X-Frame-Options
  // stop other sites from showing these pages (such as the QR code page) in a frame.
  // "Netherlands Antilles" (AN) was split into the islands' own pages.
  async redirects() {
    return [{ source: "/country/an", destination: "/country/cw", permanent: true }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
