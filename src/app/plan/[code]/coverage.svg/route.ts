import { getPlan, isGlobalRegion } from "@/lib/catalog";
import { countrySvg, coverageSvg, type MapDetail } from "@/lib/coverage-map";

/**
 * The coverage map image for one plan: the plan's own country list for a
 * regional or global plan, or a map of the country for a country plan. Cached by browsers and Vercel's CDN. Add ?detail=high for the
 * detailed version loaded when a visitor zooms in.
 */
export async function GET(
  req: Request,
  ctx: RouteContext<"/plan/[code]/coverage.svg">,
) {
  const { code } = await ctx.params;
  const plan = await getPlan(code);
  if (!plan) return new Response("Not found", { status: 404 });

  const detail: MapDetail =
    new URL(req.url).searchParams.get("detail") === "high"
      ? "high"
      : "standard";
  const mode = isGlobalRegion({ name: plan.coverageName }) ? "world" : "zoom";
  const svg =
    plan.kind === "country"
      ? await countrySvg(
          { code: plan.coverageKey, name: plan.coverageName },
          detail,
        )
      : coverageSvg(
          plan.countries.map((c) => ({ code: c.code, name: c.name })),
          mode,
          detail,
        );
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
