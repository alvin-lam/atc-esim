import "server-only";
import type Stripe from "stripe";
import QRCode from "qrcode";
import { stripe } from "./stripe";
import { decodeLines } from "./cart-codec";
import { orderRefFor } from "./order-ref";
import { createOrder, getEsim, getOrder, listEsims, RoamError, RoamOrderFailedError, type Loose } from "./roam";

/**
 * Turns a paid Stripe Checkout Session into ROAM eSIMs.
 *
 * Safe to call any number of times, from the webhook and from the
 * success page at once:
 *  - the ROAM order uses idempotencyKey "stripe-<session id>", so it is placed once;
 *  - the ROAM order id is stored on the PaymentIntent's metadata;
 *  - a refund after a permanent failure uses a Stripe idempotency key, and
 *    "refunding" is recorded before the refund so no order is placed after it.
 */

export type DeliveredEsim = {
  id: string;
  planName: string;
  /** ROAM product (plan) code, when the eSIM record includes it. */
  productCode?: string;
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
  | {
      state: "delivered";
      /** ROAM's order number (sequential; kept for support). */
      orderId: string;
      /** The random order number shown to the customer, e.g. "ATC-K7Q4-9XPM". */
      orderRef: string;
      email?: string | null;
      esims: DeliveredEsim[];
      /** Set when ROAM issued fewer eSIMs than were paid for; the missing ones are refunded. */
      shortfall?: Shortfall;
    }
  | { state: "failed"; reason: string; refund: RefundState; orderRef: string };

/**
 * What the customer should be told about their money. "pending" and "failed"
 * come from Stripe's refund object, so a refund that fails after it was
 * created (an expired card, for example) is not shown as complete.
 */
export type RefundState = "succeeded" | "pending" | "failed" | "none";

export type Shortfall = { ordered: number; issued: number; refundCents: number; currency: string; refund: RefundState };

export async function fulfillCheckoutSession(sessionId: string): Promise<FulfillmentResult> {
  const s = stripe();
  const session = await s.checkout.sessions.retrieve(sessionId, { expand: ["payment_intent"] });
  if (session.payment_status !== "paid") return { state: "awaiting_payment" };

  const pi = session.payment_intent as Stripe.PaymentIntent | null;
  if (!pi) return { state: "processing", message: "Payment is still being confirmed." };

  // A refund was started (or finished) earlier: never place an order now, and
  // finish the refund if a previous attempt stopped half way.
  if (pi.metadata.fulfillment === "failed" || pi.metadata.fulfillment === "refunding") {
    const reason = pi.metadata.fulfillment_reason || "We couldn't issue your eSIM.";
    const refund = await refundCustomer(s, pi, reason);
    // A refund started on an earlier attempt has now been made: record that.
    if (pi.metadata.fulfillment === "refunding") {
      await s.paymentIntents.update(pi.id, { metadata: { fulfillment: "failed" } });
    }
    return { state: "failed", reason, refund, orderRef: orderRefFor(session.id) };
  }

  let orderId = pi.metadata.roam_order_id;
  if (!orderId) {
    const lines = decodeLines(session.metadata?.lines);
    if (lines.length === 0) {
      return { state: "failed", reason: "Order details are missing from the payment.", refund: "none", orderRef: orderRefFor(session.id) };
    }
    try {
      const res = await createOrder(
        `stripe-${session.id}`.slice(0, 255),
        lines.map((l) => ({ productCode: l.code, quantity: l.quantity, expectedPrice: l.wholesaleCents })),
      );
      const created = extractOrderId(res);
      if (!created) throw new RoamError("Order created but no order id was returned", 502, undefined, res);
      orderId = created;
      await s.paymentIntents.update(pi.id, { metadata: { roam_order_id: created, order_ref: orderRefFor(session.id) } });
    } catch (err) {
      if (err instanceof RoamError && !err.transient) {
        // Permanent failure (insufficient balance, price changed, product gone): refund the customer.
        const reason = friendlyReason(err);
        console.error("[fulfillment] permanent ROAM failure, refunding", session.id, err.status, err.code, err.message);
        const refund = await startRefund(s, pi, reason, `${err.status} ${err.code ?? ""} ${err.message}`);
        return { state: "failed", reason, refund, orderRef: orderRefFor(session.id) };
      }
      console.error("[fulfillment] transient failure, will retry", session.id, err);
      throw err;
    }
  }

  let esims: DeliveredEsim[];
  let orderStatus: string;
  try {
    ({ esims, status: orderStatus } = await esimsForOrder(orderId));
  } catch (err) {
    if (err instanceof RoamOrderFailedError) {
      // ROAM accepted the order but it then failed without issuing eSIMs.
      const reason = "We couldn't issue your eSIM.";
      console.error("[fulfillment] ROAM order failed after creation, refunding", session.id, orderId, err.status);
      const refund = await startRefund(s, pi, reason, `order ${orderId} status ${err.status}`);
      return { state: "failed", reason, refund, orderRef: orderRefFor(session.id) };
    }
    throw err;
  }
  if (esims.length === 0 || esims.every((e) => !e.activationCode)) return { state: "provisioning", orderId };
  // Orders placed before random references existed get one now, so Find my eSIM works with it.
  const orderRef = orderRefFor(session.id);
  if (pi.metadata.order_ref !== orderRef) {
    await s.paymentIntents.update(pi.id, { metadata: { order_ref: orderRef } }).catch(() => {});
  }
  // ROAM ended the order (partial_failed) with fewer eSIMs than were paid for:
  // refund the missing ones and tell the customer.
  let shortfall: Shortfall | undefined;
  if (FAILED_ORDER_STATUSES.has(orderStatus)) {
    // The order is over: eSIMs without an activation code will never arrive,
    // and are refunded below, so they aren't shown as cards either.
    esims = esims.filter((e) => e.activationCode);
    shortfall = await refundShortfall(s, session, pi, esims);
  }
  return { state: "delivered", orderId, orderRef, email: session.customer_details?.email, esims, shortfall };
}

/**
 * Refunds the eSIMs that were paid for but never issued. Each missing eSIM is
 * refunded at the price the customer paid for it. When an issued eSIM doesn't
 * say which plan it is, it counts against the cheapest plan, so the customer
 * gets back at least what they're owed. Safe to call repeatedly.
 */
async function refundShortfall(
  s: Stripe,
  session: Stripe.Checkout.Session,
  pi: Stripe.PaymentIntent,
  issued: DeliveredEsim[],
): Promise<Shortfall | undefined> {
  const items = await s.checkout.sessions.listLineItems(session.id, { limit: 100, expand: ["data.price.product"] });
  // One entry per paid eSIM, with the price paid (after any discount).
  const units: { code: string; cents: number }[] = [];
  for (const item of items.data) {
    const product = item.price?.product;
    const code = product && typeof product === "object" && !product.deleted ? product.metadata?.plan_code : undefined;
    const qty = item.quantity ?? 0;
    for (let i = 0; i < qty; i++) {
      units.push({ code: code ?? "", cents: Math.floor(item.amount_total / qty) + (i < item.amount_total % qty ? 1 : 0) });
    }
  }
  if (issued.length >= units.length) return undefined;

  // Match issued eSIMs to paid units: by plan code first, then the cheapest left.
  const remaining = [...units].sort((a, b) => a.cents - b.cents);
  const unmatched: DeliveredEsim[] = [];
  for (const e of issued) {
    const i = e.productCode ? remaining.findIndex((u) => u.code === e.productCode) : -1;
    if (i >= 0) remaining.splice(i, 1);
    else unmatched.push(e);
  }
  remaining.splice(0, unmatched.length);

  const owed = remaining.reduce((sum, u) => sum + u.cents, 0);
  // Never more than was paid. A second refund is prevented by the check for
  // existing refunds below and by the idempotency key.
  const refundCents = Math.min(owed, pi.amount_received ?? 0);
  const base = { ordered: units.length, issued: issued.length, refundCents, currency: session.currency ?? "usd" };
  if (refundCents <= 0) return { ...base, refund: "none" };

  // Only this shortfall refund counts; a refund support made by hand for
  // another reason doesn't stop it (the idempotency key prevents duplicates).
  const existing = await s.refunds.list({ payment_intent: pi.id, limit: 100 });
  let refunds = existing.data.filter((r) => r.metadata?.missing_esims);
  if (refunds.length === 0) {
    console.error("[fulfillment] partial order, refunding missing eSIMs", session.id, `${issued.length}/${units.length}`, owed);
    await s.paymentIntents.update(pi.id, {
      metadata: { fulfillment: "partial", missing_esims: String(units.length - issued.length), partial_refund_cents: String(owed) },
    });
    refunds = [
      await s.refunds.create(
        { payment_intent: pi.id, amount: refundCents, reason: "requested_by_customer", metadata: { missing_esims: String(units.length - issued.length) } },
        { idempotencyKey: `partial-refund-${pi.id}` },
      ),
    ];
  }
  const refund: RefundState = refunds.some((r) => r.status === "succeeded")
    ? "succeeded"
    : refunds.some((r) => r.status === "pending" || r.status === "requires_action")
      ? "pending"
      : refunds.length
        ? "failed"
        : "none";
  if (refund === "failed") console.error("[fulfillment] partial refund not completed", pi.id, refunds.map((r) => `${r.id}:${r.status}`).join(","));
  return { ...base, refund };
}

/**
 * Records that a refund is under way, then refunds. If anything fails part
 * way, the next call sees "refunding" and finishes the job instead of placing
 * an order for a payment that may already be refunded.
 */
async function startRefund(s: Stripe, pi: Stripe.PaymentIntent, reason: string, detail: string): Promise<RefundState> {
  await s.paymentIntents.update(pi.id, {
    metadata: { fulfillment: "refunding", fulfillment_reason: reason, roam_error: detail.slice(0, 500) },
  });
  const refund = await refundCustomer(s, pi, reason);
  await s.paymentIntents.update(pi.id, { metadata: { fulfillment: "failed" } });
  return refund;
}

/** Makes sure the payment is refunded once, and reports the refund's real status. */
async function refundCustomer(s: Stripe, pi: Stripe.PaymentIntent, reason: string): Promise<RefundState> {
  const existing = await s.refunds.list({ payment_intent: pi.id, limit: 10 });
  let refunds = existing.data;
  if (refunds.length === 0) {
    const created = await s.refunds.create(
      { payment_intent: pi.id, reason: "requested_by_customer", metadata: { fulfillment_reason: reason.slice(0, 500) } },
      { idempotencyKey: `refund-${pi.id}` },
    );
    refunds = [created];
  }
  if (refunds.some((r) => r.status === "succeeded")) return "succeeded";
  if (refunds.some((r) => r.status === "pending" || r.status === "requires_action")) return "pending";
  console.error("[fulfillment] refund not completed", pi.id, refunds.map((r) => `${r.id}:${r.status}`).join(","));
  return "failed";
}

/** Why the order failed, in the customer's words. What happened to their money is added by the page. */
function friendlyReason(err: RoamError): string {
  const m = err.message.toLowerCase();
  if (m.includes("price")) return "The price of this plan changed while you were checking out.";
  if (m.includes("balance") || m.includes("insufficient") || m.includes("fund")) return "We couldn't issue your eSIM right now.";
  return "We couldn't issue your eSIM.";
}

/** ROAM order statuses that mean no (more) eSIMs will be issued. */
const FAILED_ORDER_STATUSES = new Set(["failed", "partial_failed", "fully_refunded", "refunded", "cancelled", "canceled"]);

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

async function esimsForOrder(orderId: string): Promise<{ esims: DeliveredEsim[]; status: string }> {
  const res = await getOrder(orderId);
  const order = res?.data?.order ?? res?.data ?? res;
  const status = typeof order?.status === "string" ? order.status.toLowerCase() : "";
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

  // A failed order with nothing to install will never finish: say so, so the
  // customer is refunded instead of waiting forever. If some eSIMs were issued
  // (partial_failed), deliver those.
  if (FAILED_ORDER_STATUSES.has(status) && !raw.some((e) => e.activationCode || e.qrCodeData)) {
    throw new RoamOrderFailedError(status);
  }

  return { esims: await Promise.all(raw.map(toDelivered)), status };
}

async function toDelivered(e: Loose): Promise<DeliveredEsim> {
  const lpa: string | undefined = e.qrCodeData || e.activationCode;
  const parts = lpa?.startsWith("LPA:") ? lpa.split("$") : [];
  return {
    id: e.displayId ?? e.iccid ?? "",
    planName: e.planName ?? e.productCode ?? "eSIM",
    productCode: e.productCode ?? e.planCode ?? undefined,
    iccid: e.iccid,
    status: e.status,
    activationCode: lpa,
    smdpAddress: parts[1],
    matchingId: parts[2],
    qrSvg: lpa ? await QRCode.toString(lpa, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) : undefined,
    expiresAt: e.expiresAt ?? undefined,
  };
}
