import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { fulfillCheckoutSession } from "@/lib/fulfillment";

/** Allows for a slow ROAM order (up to 45 s) plus the Stripe calls around it. */
export const maxDuration = 60;

/**
 * Stripe webhook. Subscribe it to:
 *   checkout.session.completed
 *   checkout.session.async_payment_succeeded
 * A 500 response makes Stripe retry, which is what we want for transient ROAM errors.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = req.headers.get("stripe-signature");
  if (!secret || !signature) return NextResponse.json({ error: "Webhook not configured" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(await req.text(), signature, secret);
  } catch (err) {
    console.error("[webhook] signature check failed", (err as Error).message);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data.object as Stripe.Checkout.Session;
    try {
      const result = await fulfillCheckoutSession(session.id);
      console.log("[webhook]", event.type, session.id, result.state);
    } catch (err) {
      console.error("[webhook] fulfillment error", session.id, err);
      return NextResponse.json({ error: "Fulfillment failed, retry" }, { status: 500 });
    }
  }

  return NextResponse.json({ received: true });
}
