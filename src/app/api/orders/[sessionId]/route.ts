import { NextResponse } from "next/server";
import { fulfillCheckoutSession } from "@/lib/fulfillment";
import { stripeConfigured } from "@/lib/stripe";

/** Allows for a slow ROAM order (up to 45 s) plus the Stripe calls around it. */
export const maxDuration = 60;

/**
 * Order status for the success page. The Checkout Session id acts as an
 * unguessable access token, like Stripe's own hosted receipt links.
 * Calling this also fulfils the order if the webhook hasn't yet.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/orders/[sessionId]">) {
  const { sessionId } = await ctx.params;
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) {
    return NextResponse.json({ state: "not_found" }, { status: 404 });
  }
  if (!stripeConfigured()) return NextResponse.json({ state: "not_found" }, { status: 404 });

  try {
    const result = await fulfillCheckoutSession(sessionId);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if ((err as { type?: string })?.type === "StripeInvalidRequestError") return NextResponse.json({ state: "not_found" }, { status: 404 });
    console.error("[orders] status error", sessionId, err);
    // Not "processing": that would tell an unpaid visitor their payment went through.
    // The page treats an error answer like a network blip and asks again.
    return NextResponse.json({ error: "Still working on it…" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
