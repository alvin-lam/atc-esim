import { NextResponse, type NextRequest } from "next/server";
import { getCatalog } from "@/lib/catalog";
import { getBalanceCents } from "@/lib/roam";
import { stripe, stripeConfigured } from "@/lib/stripe";
import { encodeLines, type PaidLine } from "@/lib/cart-codec";
import { formatData, formatDays, IP_ROUTE_LABEL } from "@/lib/format";
import { MAX_LINES, MAX_QTY_PER_LINE, STORE_NAME } from "@/lib/config";

type Body = { items?: { code?: unknown; quantity?: unknown }[] };

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(req: NextRequest) {
  if (!stripeConfigured()) return error("Checkout is not configured yet.", 503);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return error("Invalid request.", 400);
  }

  // Merge duplicate lines and validate quantities.
  const qty = new Map<string, number>();
  for (const item of body.items ?? []) {
    if (typeof item.code !== "string" || !Number.isInteger(item.quantity)) return error("Invalid cart item.", 400);
    qty.set(item.code, (qty.get(item.code) ?? 0) + (item.quantity as number));
  }
  if (qty.size === 0) return error("Your cart is empty.", 400);
  if (qty.size > MAX_LINES) return error(`You can buy up to ${MAX_LINES} different plans at once.`, 400);

  // Prices always come from the server-side catalog, never from the browser.
  const catalog = await getCatalog();
  const lines: (PaidLine & { plan: (typeof catalog.plans)[number] })[] = [];
  for (const [code, quantity] of qty) {
    const plan = catalog.plans.find((p) => p.code === code);
    if (!plan) return error("One of the plans in your cart is no longer available.", 409);
    if (quantity < 1 || quantity > MAX_QTY_PER_LINE) return error(`Quantity must be between 1 and ${MAX_QTY_PER_LINE}.`, 400);
    lines.push({ code, quantity, wholesaleCents: catalog.wholesale[code], plan });
  }

  // Don't take a payment we can't fulfil: the ROAM order is paid from the prepaid balance.
  const wholesaleTotal = lines.reduce((sum, l) => sum + l.wholesaleCents * l.quantity, 0);
  try {
    const balance = await getBalanceCents();
    if (balance < wholesaleTotal) {
      console.error(`[checkout] ROAM balance ${balance} < required ${wholesaleTotal}`);
      return error("Checkout is temporarily unavailable. Please try again later.", 503);
    }
  } catch (err) {
    console.error("[checkout] balance check failed", err);
    return error("Checkout is temporarily unavailable. Please try again later.", 503);
  }

  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || req.nextUrl.origin;
  const metadata = { lines: encodeLines(lines) };

  const session = await stripe().checkout.sessions.create({
    mode: "payment",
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
  });

  return NextResponse.json({ url: session.url });
}
