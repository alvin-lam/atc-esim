"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCart, type CartPlan } from "./cart";
import { MAX_LINES, MAX_QTY_PER_LINE } from "@/lib/config";

type Feedback = "added" | "full" | "max" | null;
const LABEL: Record<Exclude<Feedback, null>, string> = {
  added: "Added ✓",
  full: `Cart is full (${MAX_LINES} plans)`,
  max: `Max ${MAX_QTY_PER_LINE} of this plan`,
};

export function AddToCart({ plan, size = "md", buyNow = false }: { plan: CartPlan; size?: "md" | "lg"; buyNow?: boolean }) {
  const { add, lines } = useCart();
  const router = useRouter();
  const [feedback, setFeedback] = useState<Feedback>(null);

  /** Adds the plan and reports what actually happened, so a full cart isn't shown as "Added". */
  function addAndReport(): Feedback {
    const existing = lines.find((l) => l.plan.code === plan.code);
    if (existing && existing.quantity >= MAX_QTY_PER_LINE) return "max";
    if (!existing && lines.length >= MAX_LINES) return "full";
    add(plan);
    return "added";
  }

  const base =
    size === "lg"
      ? "w-full rounded-xl px-5 py-3.5 text-base font-semibold"
      : "w-full rounded-lg px-4 py-2.5 text-sm font-semibold";

  return (
    <div className={buyNow ? "flex flex-col gap-2 sm:flex-row" : ""}>
      {buyNow && (
        <button
          type="button"
          onClick={() => {
            addAndReport();
            router.push("/cart");
          }}
          className={`${base} bg-brand text-white transition hover:bg-brand-hover`}
        >
          Buy now
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          const result = addAndReport();
          setFeedback(result);
          setTimeout(() => setFeedback(null), result === "added" ? 1500 : 3000);
        }}
        className={
          buyNow
            ? `${base} border border-line bg-card text-ink transition hover:border-ink/40`
            : `${base} bg-brand text-white transition hover:bg-brand-hover`
        }
        aria-live="polite"
      >
        {feedback ? LABEL[feedback] : "Add to cart"}
      </button>
    </div>
  );
}
