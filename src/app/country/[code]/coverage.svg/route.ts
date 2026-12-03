import { getCountryPlans } from "@/lib/catalog";
import { countrySvg, type MapDetail } from "@/lib/coverage-map";

/**
 * The map image for a country or territory page. Cached by browsers and
 * Vercel's CDN. Add ?detail=high for the detailed version loaded on zoom.
 */
export async function GET(
  req: Request,
  ctx: RouteContext<"/country/[code]/coverage.svg">,
) {
  const { code } = await ctx.params;
  const { code: upper, name, local, regional } = await getCountryPlans(code);
  if (!name || local.length + regional.length === 0)
    return new Response("Not found", { status: 404 });

  const detail: MapDetail =
    new URL(req.url).searchParams.get("detail") === "high"
      ? "high"
      : "standard";
  const svg = await countrySvg({ code: upper, name }, detail);
  if (!svg) return new Response("Not found", { status: 404 });
  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      // The maps are drawn inside their pages; keep the bare SVGs out of
      // image search.
      "X-Robots-Tag": "noindex",
      "Cache-Control":
        "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400",
    },
  });
}
