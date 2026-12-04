import { NextResponse, type NextRequest } from "next/server";
import { getCatalog } from "@/lib/catalog";
import { getBalanceCents } from "@/lib/roam";
import { stripe, stripeConfigured } from "@/lib/stripe";
import { decodeLines, encodeLines, type PaidLine } from "@/lib/cart-codec";
import { formatData, formatDays, IP_ROUTE_LABEL } from "@/lib/format";
import { MAX_LINES, MAX_QTY_PER_LINE, STORE_NAME } from "@/lib/config";
import { rateLimited } from "@/lib/rate-limit";

function error(
  message: string,
  status: number,
  extra?: Record<string, unknown>,
) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

const UNAVAILABLE =
  "Checkout is temporarily unavailable. Please try again later.";

/** How long a Stripe Checkout page stays open. Stripe's minimum is 30 minutes. */
const CHECKOUT_MINUTES = 30;

/**
 * ROAM wholesale cost of the checkouts that are still open and could be paid.
 * If Stripe can't be asked, nothing is held back (the old behaviour), and an
 * order that then can't be fulfilled is refunded automatically.
 */
async function reservedByOpenCheckouts(): Promise<number> {
  try {
    const since = Math.floor(Date.now() / 1000) - (CHECKOUT_MINUTES + 1) * 60;
    let total = 0;
    for await (const session of stripe().checkout.sessions.list({
      status: "open",
      created: { gte: since },
      limit: 100,
    })) {
      for (const l of decodeLines(session.metadata?.lines)) {
        if (Number.isFinite(l.wholesaleCents) && Number.isFinite(l.quantity))
          total += l.wholesaleCents * l.quantity;
      }
    }
    return total;
  } catch (err) {
    console.error(
      "[checkout] could not list open checkouts; not holding any balance",
      err,
    );
    return 0;
  }
}

export async function POST(req: NextRequest) {
  if (!stripeConfigured()) return error("Checkout is not configured yet.", 503);
  // Each checkout calls Stripe and ROAM; this stops one client from flooding both.
  if (rateLimited(req, "checkout", 30, 10 * 60_000)) {
    return error(
      "Too many checkout attempts. Please wait a few minutes and try again.",
      429,
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return error("Invalid request.", 400);
  }
  const items =
    body && typeof body === "object"
      ? (body as { items?: unknown }).items
      : undefined;
  if (!Array.isArray(items)) return error("Invalid request.", 400);

  // Merge duplicate lines and validate quantities.
  const qty = new Map<string, number>();
  for (const item of items) {
    if (!item || typeof item !== "object")
      return error("Invalid cart item.", 400);
    const { code, quantity } = item as { code?: unknown; quantity?: unknown };
    if (typeof code !== "string" || !Number.isInteger(quantity))
      return error("Invalid cart item.", 400);
    qty.set(code, (qty.get(code) ?? 0) + (quantity as number));
  }
  if (qty.size === 0) return error("Your cart is empty.", 400);
  if (qty.size > MAX_LINES)
    return error(
      `You can buy up to ${MAX_LINES} different plans at once.`,
      400,
    );

  // Prices always come from the server-side catalog, never from the browser.
  let catalog: Awaited<ReturnType<typeof getCatalog>>;
  try {
    catalog = await getCatalog();
  } catch (err) {
    console.error("[checkout] catalog unavailable", err);
    return error(UNAVAILABLE, 503);
  }
  // Name every plan that has left the catalog, so the cart can say which to remove.
  const retired = [...qty.keys()].filter(
    (code) => !catalog.plans.some((p) => p.code === code),
  );
  if (retired.length > 0) {
    return error(
      retired.length === 1
        ? "One of the plans in your cart is no longer available. Remove it to continue."
        : `${retired.length} plans in your cart are no longer available. Remove them to continue.`,
      409,
      { unavailable: retired },
    );
  }
  const lines: (PaidLine & { plan: (typeof catalog.plans)[number] })[] = [];
  for (const [code, quantity] of qty) {
    const plan = catalog.plans.find((p) => p.code === code)!;
    if (quantity < 1 || quantity > MAX_QTY_PER_LINE)
      return error(`Quantity must be between 1 and ${MAX_QTY_PER_LINE}.`, 400);
    lines.push({
      code,
      quantity,
      wholesaleCents: catalog.wholesale[code],
      plan,
    });
  }

  // Don't take a payment we can't fulfil: the ROAM order is paid from the prepaid balance.
  const wholesaleTotal = lines.reduce(
    (sum, l) => sum + l.wholesaleCents * l.quantity,
    0,
  );
  // Checkouts still open could each be paid, so the balance they would use is
  // held back: several shoppers at once can't add up to more than the balance.
  try {
    const [balance, reserved] = await Promise.all([
      getBalanceCents(),
      reservedByOpenCheckouts(),
    ]);
    if (balance - reserved < wholesaleTotal) {
      console.error(
        `[checkout] ROAM balance ${balance} minus ${reserved} held for open checkouts < required ${wholesaleTotal}`,
      );
      return error(UNAVAILABLE, 503);
    }
  } catch (err) {
    console.error("[checkout] balance check failed", err);
    return error(UNAVAILABLE, 503);
  }

  const origin =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || req.nextUrl.origin;
  const metadata = { lines: encodeLines(lines) };

  // Shoppers tick a box on Stripe's page confirming their phone works with
  // eSIM and that installed eSIMs can't be refunded. A ticked box is stronger
  // proof than small print if a charge is disputed. Stripe needs a Terms URL in
  // the account's public details for this; if it ever refuses, checkout goes
  // ahead without the box rather than failing.
  const consent = {
    consent_collection: { terms_of_service: "required" as const },
    custom_text: {
      terms_of_service_acceptance: {
        message: `My phone is unlocked and supports eSIM. I agree to the [Terms](${origin}/terms), including no refunds once the eSIM is installed or activated, and a 20% restocking fee on earlier refunds.`,
      },
    },
  };

  let session: Awaited<
    ReturnType<ReturnType<typeof stripe>["checkout"]["sessions"]["create"]>
  >;
  const params: Parameters<
    ReturnType<typeof stripe>["checkout"]["sessions"]["create"]
  >[0] = {
    mode: "payment",
    // A short window keeps the balance held for open checkouts close to real demand.
    expires_at: Math.floor(Date.now() / 1000) + CHECKOUT_MINUTES * 60,
    line_items: lines.map((l) => ({
      quantity: l.quantity,
      price_data: {
        currency: l.plan.currency.toLowerCase(),
        unit_amount: l.plan.priceCents,
        product_data: {
          name: `${l.plan.coverageName} eSIM`,
          description: [
            formatData(l.plan.dataMb, l.plan.daily),
            formatDays(l.plan.days),
            l.plan.ipRoute && IP_ROUTE_LABEL[l.plan.ipRoute],
            l.plan.code,
          ]
            .filter(Boolean)
            .join(" · "),
          metadata: { plan_code: l.code },
        },
      },
    })),
    metadata,
    payment_intent_data: { metadata, description: `${STORE_NAME} order` },
    success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/cart`,
  };
  try {
    try {
      session = await stripe().checkout.sessions.create({
        ...params,
        ...consent,
      });
    } catch (err) {
      if (!/terms of service|terms_of_service/i.test(String(err))) throw err;
      console.error(
        "[checkout] consent box refused; continuing without it",
        err,
      );
      session = await stripe().checkout.sessions.create(params);
    }
  } catch (err) {
    console.error("[checkout] Stripe session failed", err);
    return error(UNAVAILABLE, 503);
  }

  return NextResponse.json({ url: session.url });
}
