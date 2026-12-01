import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderStatus } from "./order-status";

export const metadata: Metadata = { title: "Your eSIM", robots: { index: false } };

export default function SuccessPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-12 sm:px-6">
      <Suspense fallback={<p className="text-muted">Loading your order…</p>}>
        <OrderStatus />
      </Suspense>
    </div>
  );
}
