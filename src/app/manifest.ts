import type { MetadataRoute } from "next";
import { SITE_NAME } from "@/lib/config";
import { SITE_DESCRIPTION } from "@/lib/seo";

/**
 * Served at /manifest.webmanifest and linked from every page. Android uses it
 * for the home-screen name, icon and colors; iPhone uses apple-icon.png.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: "eSIM by ATC",
    description: SITE_DESCRIPTION,
    start_url: "/",
    scope: "/",
    display: "standalone",
    theme_color: "#0e5a4b",
    background_color: "#f8f7f3",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
