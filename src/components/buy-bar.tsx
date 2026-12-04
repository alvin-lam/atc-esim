"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart, type CartPlan } from "./cart";
import { MAX_LINES } from "@/lib/config";

/**
 * On phones and tablets the plan page's buy box sits below the plan facts and
 * maps, so this bar keeps the price and a Buy now button at the bottom of the
 * screen until the real buy box scrolls into view. Hidden on wide screens,
 * where the buy box is a sticky side column.
 */
export function BuyBar({
  plan,
  title,
  price,
  wasPrice,
  targetId,
}: {
  plan: CartPlan;
  /** Short plan name, e.g. "3 GB for 7 days". */
  title: string;
  price: string;
  wasPrice?: string;
  /** id of the buy box this bar stands in for. */
  targetId: string;
}) {
  const { add, lines } = useCart();
  const router = useRouter();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const box = document.getElementById(targetId);
    if (!box) return;
    // Show the bar only while the buy box is still below the screen. Once it
    // has been reached (or scrolled past, near the footer), the bar hides.
    const io = new IntersectionObserver(([e]) => {
      setVisible(!e.isIntersecting && e.boundingClientRect.top > 0);
    });
    io.observe(box);
    return () => io.disconnect();
  }, [targetId]);

  // Lets the floating "back to top" button move up while the bar shows.
  useEffect(() => {
    const root = document.documentElement;
    if (visible) root.dataset.buybar = "";
    else delete root.dataset.buybar;
    return () => {
      delete root.dataset.buybar;
    };
  }, [visible]);

  function buyNow() {
    const inCart = lines.some((l) => l.plan.code === plan.code);
    if (inCart || lines.length < MAX_LINES) add(plan);
    router.push("/cart");
  }

  return (
    <div
      aria-hidden={!visible}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur transition duration-200 motion-reduce:transition-none lg:hidden ${
        visible
          ? "translate-y-0 opacity-100"
          : "pointer-events-none translate-y-full opacity-0"
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-muted">{title}</p>
          <p className="text-xl font-semibold tracking-tight">
            {wasPrice && (
              <span className="mr-1.5 text-sm font-normal text-muted line-through">
                {wasPrice}
              </span>
            )}
            {price} <span className="text-xs font-normal text-muted">USD</span>
          </p>
        </div>
        <button
          type="button"
          onClick={buyNow}
          tabIndex={visible ? 0 : -1}
          className="shrink-0 rounded-xl bg-brand px-6 py-3 text-base font-semibold text-white transition hover:bg-brand-hover"
        >
          Buy now
        </button>
      </div>
    </div>
  );
}
