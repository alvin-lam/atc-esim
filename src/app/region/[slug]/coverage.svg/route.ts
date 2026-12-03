import { getRegionPlans, isGlobalRegion } from "@/lib/catalog";
import { coverageSvg, type MapDetail } from "@/lib/coverage-map";

/**
 * The coverage map image for a region page. Cached by browsers and Vercel's CDN.
 * Add ?detail=high for the detailed version loaded when a visitor zooms in.
 */
export async function GET(
  req: Request,
  ctx: RouteContext<"/region/[slug]/coverage.svg">,
) {
  const { slug } = await ctx.params;
  const { region, plans } = await getRegionPlans(slug);
  if (!region || plans.length === 0)
    return new Response("Not found", { status: 404 });

  // Plans under one name can differ slightly in coverage; map the widest.
  const countries = plans.reduce(
    (a, p) => (p.countries.length > a.length ? p.countries : a),
    plans[0].countries,
  );
  const mode = isGlobalRegion(region) ? "world" : "zoom";
  const detail: MapDetail =
    new URL(req.url).searchParams.get("detail") === "high"
      ? "high"
      : "standard";
  return new Response(
    coverageSvg(
      countries.map((c) => ({ code: c.code, name: c.name })),
      mode,
      detail,
    ),
    {
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        // The maps are drawn inside their pages; keep the bare SVGs out of
        // image search.
        "X-Robots-Tag": "noindex",
        "Cache-Control":
          "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400",
      },
    },
  );
}
