import { NextResponse, type NextRequest } from "next/server";
import { getCatalog } from "@/lib/catalog";
import { MAX_LINES } from "@/lib/config";
import { rateLimited } from "@/lib/rate-limit";

/**
 * Current details for the plans in a visitor's cart, so the cart shows today's
 * prices instead of the ones saved when each plan was added. Plans missing from
 * the answer are no longer sold. Returns public fields only (no wholesale).
 */
export async function POST(req: NextRequest) {
  if (rateLimited(req, "cart-refresh", 60, 10 * 60_000)) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const codes = body && typeof body === "object" ? (body as { codes?: unknown }).codes : undefined;
  if (!Array.isArray(codes) || codes.length > MAX_LINES || !codes.every((c) => typeof c === "string")) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    const { plans } = await getCatalog();
    const current = Object.fromEntries(
      plans
        .filter((p) => codes.includes(p.code))
        .map((p) => [
          p.code,
          {
            code: p.code,
            coverageName: p.coverageName,
            coverageKey: p.coverageKey,
            kind: p.kind,
            dataMb: p.dataMb,
            days: p.days,
            daily: p.daily,
            priceCents: p.priceCents,
            currency: p.currency,
            ipRoute: p.ipRoute,
          },
        ]),
    );
    return NextResponse.json({ plans: current }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[cart/refresh] catalog unavailable", err);
    return NextResponse.json({ error: "Prices could not be refreshed." }, { status: 503 });
  }
}
