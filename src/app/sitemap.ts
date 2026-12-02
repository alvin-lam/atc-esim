import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/catalog";
import { SITE_URL } from "@/lib/seo";

/** Rebuilt hourly, so new plans and destinations from ROAM are picked up. */
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { destinations, regions, plans } = await getCatalog();
  const now = new Date();
  const url = (path: string) => `${SITE_URL}${path}`;

  return [
    { url: url("/"), lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: url("/destinations"), lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: url("/faq"), lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: url("/compatibility"), lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: url("/install-guide"), lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: url("/contact"), lastModified: now, changeFrequency: "yearly", priority: 0.4 },
    { url: url("/find-my-esim"), lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: url("/terms"), lastModified: now, changeFrequency: "yearly", priority: 0.2 },
    { url: url("/privacy"), lastModified: now, changeFrequency: "yearly", priority: 0.2 },
    ...destinations.map((d) => ({
      url: url(`/country/${d.code.toLowerCase()}`),
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
    ...regions.map((r) => ({
      url: url(`/region/${r.slug}`),
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.7,
    })),
    ...plans.map((p) => ({
      url: url(`/plan/${p.code}`),
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.5,
    })),
  ];
}
