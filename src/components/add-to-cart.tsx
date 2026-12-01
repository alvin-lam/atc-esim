"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCart, type CartPlan } from "./cart";

export function AddToCart({ plan, size = "md", buyNow = false }: { plan: CartPlan; size?: "md" | "lg"; buyNow?: boolean }) {
  const { add } = useCart();
  const router = useRouter();
  const [added, setAdded] = useState(false);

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
            add(plan);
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
          add(plan);
          setAdded(true);
          setTimeout(() => setAdded(false), 1500);
        }}
        className={
          buyNow
            ? `${base} border border-line bg-card text-ink transition hover:border-ink/40`
            : `${base} bg-brand text-white transition hover:bg-brand-hover`
        }
        aria-live="polite"
      >
        {added ? "Added ✓" : "Add to cart"}
      </button>
    </div>
  );
}
