"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCart, type CartPlan } from "@/components/cart";
import {
  flagEmoji,
  formatData,
  formatDays,
  formatPrice,
  IP_ROUTE_LABEL,
} from "@/lib/format";
import { MAX_QTY_PER_LINE } from "@/lib/config";

export default function CartPage() {
  const { lines, ready, setQuantity, remove, refresh } = useCart();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Plans in the cart that are no longer sold. */
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const refreshed = useRef(false);

  // Once per visit, swap saved prices for today's and flag plans no longer sold.
  useEffect(() => {
    if (!ready || refreshed.current || lines.length === 0) return;
    refreshed.current = true;
    fetch("/api/cart/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ codes: lines.map((l) => l.plan.code) }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { plans?: Record<string, CartPlan> } | null) => {
        if (!data?.plans) return;
        refresh(data.plans);
        setUnavailable(
          lines.map((l) => l.plan.code).filter((code) => !data.plans![code]),
        );
      })
      .catch(() => {
        /* keep the saved prices; checkout re-prices on the server anyway */
      });
  }, [ready, lines, refresh]);

  const blocked = lines.some((l) => unavailable.includes(l.plan.code));
  // Plans no longer sold can't be bought, so they don't count towards the total.
  const subtotalCents = lines
    .filter((l) => !unavailable.includes(l.plan.code))
    .reduce((n, l) => n + l.quantity * l.plan.priceCents, 0);

  async function checkout() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: lines.map((l) => ({
            code: l.plan.code,
            quantity: l.quantity,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (Array.isArray(data.unavailable)) setUnavailable(data.unavailable);
      if (!res.ok || !data.url)
        throw new Error(
          data.error || "Something went wrong. Please try again.",
        );
      window.location.href = data.url;
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  if (!ready)
    return (
      <div className="mx-auto max-w-3xl px-4 pt-12 text-muted sm:px-6">
        Loading your cart…
      </div>
    );

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 pt-16 text-center sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">
          Your cart is empty
        </h1>
        <p className="mt-2 text-muted">Find a plan for your next trip.</p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-xl bg-brand px-5 py-3 font-semibold text-white hover:bg-brand-hover"
        >
          Browse destinations
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pt-10 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">Your cart</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
        <ul className="h-fit divide-y divide-line rounded-2xl border border-line bg-card">
          {lines.map(({ plan, quantity }) => (
            <li
              key={plan.code}
              className="flex flex-wrap items-center gap-4 p-5"
            >
              <span className="flag text-3xl">
                {plan.kind === "country" ? flagEmoji(plan.coverageKey) : "🌐"}
              </span>
              <div className="min-w-0 flex-1 basis-[calc(100%-4rem)] sm:basis-0">
                <Link
                  href={`/plan/${plan.code}`}
                  className="font-medium hover:underline"
                >
                  {plan.coverageName}
                </Link>
                <p className="text-sm text-muted">
                  {formatData(plan.dataMb, plan.daily)} ·{" "}
                  {formatDays(plan.days)}
                  {plan.ipRoute && ` · ${IP_ROUTE_LABEL[plan.ipRoute]}`}
                </p>
                {unavailable.includes(plan.code) && (
                  <p className="mt-1 text-sm font-medium text-danger">
                    No longer available. Remove it to check out.
                  </p>
                )}
              </div>
              <div className="flex items-center rounded-lg border border-line">
                <button
                  type="button"
                  aria-label={`Decrease quantity of ${plan.coverageName}`}
                  onClick={() => setQuantity(plan.code, quantity - 1)}
                  disabled={quantity <= 1}
                  className="px-3 py-1.5 text-lg disabled:opacity-30"
                >
                  −
                </button>
                <span className="w-8 text-center tabular-nums">{quantity}</span>
                <button
                  type="button"
                  aria-label={`Increase quantity of ${plan.coverageName}`}
                  onClick={() => setQuantity(plan.code, quantity + 1)}
                  disabled={quantity >= MAX_QTY_PER_LINE}
                  className="px-3 py-1.5 text-lg disabled:opacity-30"
                >
                  +
                </button>
              </div>
              <p className="w-20 text-right font-medium tabular-nums">
                {formatPrice(plan.priceCents * quantity, plan.currency)}
              </p>
              <button
                type="button"
                onClick={() => remove(plan.code)}
                className="text-sm text-muted hover:text-danger"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>

        <aside className="h-fit rounded-2xl border border-line bg-card p-6">
          <div className="flex justify-between text-lg font-semibold">
            <span>Total (USD)</span>
            <span className="tabular-nums">{formatPrice(subtotalCents)}</span>
          </div>
          <p className="mt-1 text-sm text-muted">
            One eSIM per quantity. Taxes included where applicable.
          </p>
          <button
            type="button"
            onClick={checkout}
            disabled={busy || blocked}
            className="mt-6 w-full rounded-xl bg-brand px-5 py-3.5 font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
          >
            {busy ? "Redirecting to payment…" : "Checkout"}
          </button>
          {blocked && !error && (
            <p
              role="alert"
              className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-danger"
            >
              Remove the plans marked &quot;No longer available&quot; to check
              out.
            </p>
          )}
          {error && (
            <p
              role="alert"
              className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-danger"
            >
              {error}
            </p>
          )}
          <p className="mt-4 text-xs text-muted">
            Secure payment by Stripe. Check that your phone is unlocked and{" "}
            <Link
              href="/compatibility"
              className="underline underline-offset-2 hover:text-ink"
            >
              supports eSIM
            </Link>{" "}
            before you buy.
          </p>
          <p className="mt-2 text-xs text-muted">
            <strong className="font-medium text-ink">
              No refunds once an eSIM is installed or activated.
            </strong>{" "}
            Earlier refunds carry a 20% restocking fee.{" "}
            <Link
              href="/faq#refunds"
              className="underline underline-offset-2 hover:text-ink"
            >
              Refund Policy
            </Link>
          </p>
          <p className="mt-2 text-xs text-muted">
            By checking out, you agree to our{" "}
            <Link
              href="/terms"
              className="underline underline-offset-2 hover:text-ink"
            >
              Terms
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy"
              className="underline underline-offset-2 hover:text-ink"
            >
              Privacy
            </Link>
            .
          </p>
        </aside>
      </div>
    </div>
  );
}
