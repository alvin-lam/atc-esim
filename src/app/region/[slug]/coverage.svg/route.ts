import { getRegionPlans, isGlobalRegion } from "@/lib/catalog";
import { coverageSvg } from "@/lib/coverage-map";

/** The coverage map image for a region page. Cached by browsers and Vercel's CDN. */
export async function GET(_req: Request, ctx: RouteContext<"/region/[slug]/coverage.svg">) {
  const { slug } = await ctx.params;
  const { region, plans } = await getRegionPlans(slug);
  if (!region || plans.length === 0) return new Response("Not found", { status: 404 });

  // Plans under one name can differ slightly in coverage; map the widest.
  const countries = plans.reduce((a, p) => (p.countries.length > a.length ? p.countries : a), plans[0].countries);
  const mode = isGlobalRegion(region) ? "world" : "zoom";
  return new Response(coverageSvg(countries.map((c) => ({ code: c.code, name: c.name })), mode), {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400",
    },
  });
}
