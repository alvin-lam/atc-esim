"use client";

import Link from "next/link";
import { useCart } from "./cart";

export function CartLink() {
  const { count, ready } = useCart();
  return (
    <Link
      href="/cart"
      className="relative inline-flex items-center gap-2 rounded-full border border-line bg-card px-4 py-2 text-sm font-medium hover:border-ink/30 max-[419px]:gap-1.5 max-[419px]:px-3 max-[359px]:px-2.5"
    >
      <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6.2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="9.5" cy="19.5" r="1.3" />
        <circle cx="17" cy="19.5" r="1.3" />
      </svg>
      {/* Below 420 px the word is for screen readers only, leaving room for the store name. */}
      <span className="max-[419px]:sr-only">Cart</span>
      {ready && count > 0 && (
        <span className="ml-0.5 min-w-5 rounded-full bg-brand px-1.5 text-center text-xs leading-5 text-white">{count}</span>
      )}
    </Link>
  );
}
