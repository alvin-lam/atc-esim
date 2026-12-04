import { NextResponse, type NextRequest } from "next/server";
import { fulfillCheckoutSession } from "@/lib/fulfillment";
import { stripeConfigured } from "@/lib/stripe";
import { rateLimited } from "@/lib/rate-limit";
import { getUsage, type EsimUsage } from "@/lib/usage";

/**
 * Data usage for the eSIMs in one order. Like the order route, the Checkout
 * Session id is the access token, and only that order's eSIMs are looked up.
 */
export async function GET(
  req: NextRequest,
  ctx: RouteContext<"/api/orders/[sessionId]/usage">,
) {
  const { sessionId } = await ctx.params;
  const noStore = { "Cache-Control": "no-store" };
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId) || !stripeConfigured()) {
    return NextResponse.json({ usage: [] }, { status: 404, headers: noStore });
  }
  if (rateLimited(req, "usage", 30, 10 * 60_000)) {
    return NextResponse.json(
      { error: "Too many refreshes. Try again in a few minutes." },
      { status: 429, headers: noStore },
    );
  }

  try {
    const order = await fulfillCheckoutSession(sessionId);
    if (order.state !== "delivered")
      return NextResponse.json({ usage: [] }, { headers: noStore });
    const iccids = order.esims
      .map((e) => e.iccid)
      .filter((x): x is string => Boolean(x));
    const found = await Promise.all(
      iccids.map((id) => getUsage(id).catch(() => undefined)),
    );
    const usage = found.filter((u): u is EsimUsage => Boolean(u));
    return NextResponse.json(
      { usage, checkedAt: new Date().toISOString() },
      { headers: noStore },
    );
  } catch (err) {
    // An unknown session id is "not found", as on the order route.
    if ((err as { type?: string })?.type === "StripeInvalidRequestError") {
      return NextResponse.json(
        { usage: [] },
        { status: 404, headers: noStore },
      );
    }
    console.error("[usage] error", sessionId, err);
    return NextResponse.json(
      { error: "Usage isn't available right now." },
      { status: 503, headers: noStore },
    );
  }
}
