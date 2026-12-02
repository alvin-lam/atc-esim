import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { stripe, stripeConfigured } from "@/lib/stripe";
import { normalizeOrderRef } from "@/lib/order-ref";
import { rateLimited } from "@/lib/rate-limit";

/**
 * "Find my eSIM": matches an order number and the email used at checkout,
 * and returns the link to that order's page (which shows the QR code).
 *
 * Both details must match. Every failure returns the same message after the
 * same delay, and attempts are rate limited, so the endpoint doesn't reveal
 * which order numbers or emails exist.
 */

// A new response each time: a response body can only be sent once.
const notFound = () =>
  NextResponse.json(
    { error: "We couldn't find an order with those details. Check the order number and the email you paid with." },
    { status: 404 },
  );

/** Every answer takes at least this long, so response times don't reveal whether an order exists. */
const MIN_RESPONSE_MS = 900;

export async function POST(req: NextRequest) {
  const started = Date.now();
  const answer = async (res: NextResponse) => {
    const wait = MIN_RESPONSE_MS + Math.random() * 200 - (Date.now() - started);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    return res;
  };

  // A few tries per visitor is plenty; this stops anyone guessing order numbers.
  if (rateLimited(req, "lookup", 10, 10 * 60_000)) {
    return answer(NextResponse.json({ error: "Too many attempts. Please wait a few minutes and try again." }, { status: 429 }));
  }
  if (!stripeConfigured()) return answer(notFound());

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return answer(NextResponse.json({ error: "Invalid request." }, { status: 400 }));
  }
  const fields = body && typeof body === "object" ? (body as { email?: unknown; orderNumber?: unknown }) : {};

  const email = typeof fields.email === "string" ? fields.email.trim().toLowerCase() : "";
  const raw = typeof fields.orderNumber === "string" ? fields.orderNumber.trim().toUpperCase() : "";
  // Order numbers are ROAM's ("ALL-ORD000123"). Orders shown briefly with a random
  // "ATC-XXXX-XXXX" reference can still be found with it.
  const ref = normalizeOrderRef(raw);
  const legacy = /^ALL-ORD\d{3,12}$/.test(raw) ? raw : null;
  if (!/^\S+@\S+\.\S+$/.test(email) || (!ref && !legacy)) {
    return answer(NextResponse.json({ error: "Enter the email you paid with and your order number." }, { status: 400 }));
  }

  try {
    const s = stripe();
    const query = ref ? `metadata['order_ref']:'${ref}'` : `metadata['roam_order_id']:'${legacy}'`;
    const found = await s.paymentIntents.search({ query, limit: 5 });

    for (const pi of found.data) {
      const sessions = await s.checkout.sessions.list({ payment_intent: pi.id, limit: 1 });
      const session: Stripe.Checkout.Session | undefined = sessions.data[0];
      const paidWith = (session?.customer_details?.email ?? pi.receipt_email ?? "").toLowerCase();
      if (session && paidWith === email) {
        return answer(NextResponse.json({ url: `/checkout/success?session_id=${encodeURIComponent(session.id)}` }));
      }
    }
    return answer(notFound());
  } catch (err) {
    console.error("[lookup] order lookup failed", err);
    return answer(NextResponse.json({ error: "Something went wrong. Please try again in a moment." }, { status: 502 }));
  }
}
