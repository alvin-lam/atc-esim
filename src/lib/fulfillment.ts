import "server-only";
import type Stripe from "stripe";
import QRCode from "qrcode";
import { stripe } from "./stripe";
import { decodeLines } from "./cart-codec";
import { createOrder, getEsim, getOrder, listEsims, RoamError, type Loose } from "./roam";
import { emailConfigured, sendEsimEmail } from "./email";
import { STORE_NAME, SUPPORT_EMAIL } from "./config";

/**
 * Turns a paid Stripe Checkout Session into ROAM eSIMs.
 *
 * Safe to call any number of times, from the webhook and from the
 * success page at once:
 *  - the ROAM order uses idempotencyKey "stripe-<session id>", so it is placed once;
 *  - the ROAM order id is stored on the PaymentIntent's metadata;
 *  - a refund after a permanent failure uses a Stripe idempotency key.
 */

export type DeliveredEsim = {
  id: string;
  planName: string;
  iccid?: string;
  status?: string;
  activationCode?: string;
  smdpAddress?: string;
  matchingId?: string;
  qrSvg?: string;
  expiresAt?: string;
};

export type FulfillmentResult =
  | { state: "awaiting_payment" }
  | { state: "processing"; message?: string }
  | { state: "provisioning"; orderId: string }
  | { state: "delivered"; orderId: string; email?: string | null; esims: DeliveredEsim[] }
  | { state: "failed"; reason: string; refunded: boolean };

export async function fulfillCheckoutSession(sessionId: string): Promise<FulfillmentResult> {
  const s = stripe();
  const session = await s.checkout.sessions.retrieve(sessionId, { expand: ["payment_intent"] });
  if (session.payment_status !== "paid") return { state: "awaiting_payment" };

  const pi = session.payment_intent as Stripe.PaymentIntent | null;
  if (!pi) return { state: "processing", message: "Payment is still being confirmed." };

  if (pi.metadata.fulfillment === "failed") {
    return { state: "failed", reason: pi.metadata.fulfillment_reason || "Order could not be issued.", refunded: true };
  }

  let orderId = pi.metadata.roam_order_id;
  if (!orderId) {
    const lines = decodeLines(session.metadata?.lines);
    if (lines.length === 0) {
      return { state: "failed", reason: "Order details are missing from the payment.", refunded: false };
    }
    try {
      const res = await createOrder(
        `stripe-${session.id}`.slice(0, 255),
        lines.map((l) => ({ productCode: l.code, quantity: l.quantity, expectedPrice: l.wholesaleCents })),
      );
      const created = extractOrderId(res);
      if (!created) throw new RoamError("Order created but no order id was returned", 502, undefined, res);
      orderId = created;
      await s.paymentIntents.update(pi.id, { metadata: { roam_order_id: created } });
    } catch (err) {
      if (err instanceof RoamError && !err.transient) {
        // Permanent failure (insufficient balance, price changed, product gone): refund the customer.
        await s.refunds.create({ payment_intent: pi.id, reason: "requested_by_customer" }, { idempotencyKey: `refund-${pi.id}` });
        const reason = friendlyReason(err);
        await s.paymentIntents.update(pi.id, {
          metadata: { fulfillment: "failed", fulfillment_reason: reason, roam_error: `${err.status} ${err.code ?? ""} ${err.message}`.slice(0, 500) },
        });
        console.error("[fulfillment] permanent ROAM failure, refunded", session.id, err.status, err.code, err.message);
        return { state: "failed", reason, refunded: true };
      }
      console.error("[fulfillment] transient failure, will retry", session.id, err);
      throw err;
    }
  }

  const esims = await esimsForOrder(orderId);
  if (esims.length === 0 || esims.every((e) => !e.activationCode)) return { state: "provisioning", orderId };

  const email = session.customer_details?.email;
  if (email && pi.metadata.email_sent !== "true" && emailConfigured()) {
    await emailQrCodes(session, pi, orderId, email, esims);
  }
  return { state: "delivered", orderId, email, esims };
}

/** Emails the QR codes once per order. Failures are logged, never thrown. */
async function emailQrCodes(
  session: Stripe.Checkout.Session,
  pi: Stripe.PaymentIntent,
  orderId: string,
  to: string,
  esims: DeliveredEsim[],
) {
  // The success URL was stored with a {CHECKOUT_SESSION_ID} placeholder; it points at this order's page.
  const orderUrl = (session.success_url ?? "").replace("{CHECKOUT_SESSION_ID}", session.id);
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || (orderUrl ? new URL(orderUrl).origin : "");
  const sent = await sendEsimEmail(to, `esim-email-${session.id}`, {
    storeName: STORE_NAME,
    siteUrl,
    orderId,
    orderUrl: orderUrl || siteUrl,
    esims,
    supportEmail: SUPPORT_EMAIL || undefined,
  });
  if (sent) {
    try {
      await stripe().paymentIntents.update(pi.id, { metadata: { email_sent: "true" } });
    } catch (err) {
      // Resend's idempotency key still prevents a duplicate within 24 hours.
      console.error("[fulfillment] email sent but could not mark it on the payment", session.id, err);
    }
  }
}

function friendlyReason(err: RoamError): string {
  const m = err.message.toLowerCase();
  if (m.includes("balance") || m.includes("insufficient") || m.includes("fund")) {
    return "We couldn't issue your eSIM right now. Your payment has been refunded in full.";
  }
  if (m.includes("price")) {
    return "The price of this plan changed while you were checking out. Your payment has been refunded in full.";
  }
  return "We couldn't issue your eSIM. Your payment has been refunded in full.";
}

/** The order-create response shape is not documented, so look in the likely places. */
function extractOrderId(res: Loose): string | undefined {
  const candidates = [res?.data?.order, res?.data, res?.order, res];
  for (const c of candidates) {
    if (!c || typeof c !== "object") continue;
    for (const key of ["orderId", "displayId", "orderNumber", "id"]) {
      if (typeof c[key] === "string" && c[key]) return c[key];
    }
  }
  return undefined;
}

async function esimsForOrder(orderId: string): Promise<DeliveredEsim[]> {
  const res = await getOrder(orderId);
  const order = res?.data?.order ?? res?.data ?? res;
  let raw: Loose[] = order?.esims ?? order?.esimProfiles ?? order?.items?.flatMap((i: Loose) => i?.esims ?? []) ?? [];

  if (raw.length === 0) {
    // Fall back to scanning recent eSIMs for this order number.
    for (let page = 1; page <= 3; page++) {
      const list = await listEsims(page);
      const items: Loose[] = list?.data?.esims ?? [];
      raw.push(...items.filter((e) => e.orderNumber === orderId || e.orderId === orderId));
      if (!list?.data?.pagination?.hasNextPage) break;
    }
  }

  // Fill in activation details when the order view doesn't include them.
  raw = await Promise.all(
    raw.map(async (e) => {
      if (e.activationCode || e.qrCodeData) return e;
      const id = e.displayId ?? e.iccid;
      if (!id) return e;
      try {
        return (await getEsim(id))?.data?.esim ?? e;
      } catch {
        return e;
      }
    }),
  );

  return Promise.all(raw.map(toDelivered));
}

async function toDelivered(e: Loose): Promise<DeliveredEsim> {
  const lpa: string | undefined = e.qrCodeData || e.activationCode;
  const parts = lpa?.startsWith("LPA:") ? lpa.split("$") : [];
  return {
    id: e.displayId ?? e.iccid ?? "",
    planName: e.planName ?? e.productCode ?? "eSIM",
    iccid: e.iccid,
    status: e.status,
    activationCode: lpa,
    smdpAddress: parts[1],
    matchingId: parts[2],
    qrSvg: lpa ? await QRCode.toString(lpa, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) : undefined,
    expiresAt: e.expiresAt ?? undefined,
  };
}
