import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { stripe, stripeConfigured } from "@/lib/stripe";

/**
 * "Find my eSIM": matches an order number and the email used at checkout,
 * and returns the link to that order's page (which shows the QR code).
 *
 * Both details must match. Every failure returns the same message, so the
 * endpoint doesn't reveal which order numbers or emails exist.
 */

// A new response each time: a response body can only be sent once.
const notFound = () =>
  NextResponse.json(
    { error: "We couldn't find an order with those details. Check the order number and the email you paid with." },
    { status: 404 },
  );

export async function POST(req: NextRequest) {
  if (!stripeConfigured()) return notFound();

  let body: { email?: unknown; orderNumber?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const orderNumber = typeof body.orderNumber === "string" ? body.orderNumber.trim().toUpperCase() : "";
  if (!/^\S+@\S+\.\S+$/.test(email) || !/^[A-Z0-9-]{4,40}$/.test(orderNumber)) {
    return NextResponse.json({ error: "Enter the email you paid with and your order number." }, { status: 400 });
  }

  try {
    const s = stripe();
    // The order number is saved on the payment once the eSIM order is placed.
    const found = await s.paymentIntents.search({ query: `metadata['roam_order_id']:'${orderNumber}'`, limit: 5 });

    for (const pi of found.data) {
      const sessions = await s.checkout.sessions.list({ payment_intent: pi.id, limit: 1 });
      const session: Stripe.Checkout.Session | undefined = sessions.data[0];
      const paidWith = (session?.customer_details?.email ?? pi.receipt_email ?? "").toLowerCase();
      if (session && paidWith === email) {
        return NextResponse.json({ url: `/checkout/success?session_id=${encodeURIComponent(session.id)}` });
      }
    }
    return notFound();
  } catch (err) {
    console.error("[lookup] order lookup failed", err);
    return NextResponse.json({ error: "Something went wrong. Please try again in a moment." }, { status: 502 });
  }
}
