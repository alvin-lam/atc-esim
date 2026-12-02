"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { MAX_LINES, MAX_QTY_PER_LINE } from "@/lib/config";
import type { IpRoute } from "@/lib/format";

/** Display snapshot only. Prices are re-checked on the server at checkout. */
export type CartPlan = {
  code: string;
  coverageName: string;
  coverageKey: string;
  kind: "country" | "region";
  dataMb: number;
  days: number;
  daily: boolean;
  priceCents: number;
  currency: string;
  ipRoute?: IpRoute;
};
export type CartLine = { plan: CartPlan; quantity: number };

type CartState = {
  lines: CartLine[];
  ready: boolean;
  count: number;
  subtotalCents: number;
  add: (plan: CartPlan) => void;
  setQuantity: (code: string, quantity: number) => void;
  remove: (code: string) => void;
  clear: () => void;
  /** Replaces saved plan details (prices, names) with the server's current ones. */
  refresh: (current: Record<string, CartPlan>) => void;
};

const CartContext = createContext<CartState | null>(null);

/** True for a saved cart entry with every field the cart needs, in the right type. */
function isCartLine(v: unknown): v is CartLine {
  if (!v || typeof v !== "object") return false;
  const { plan, quantity } = v as { plan?: Record<string, unknown>; quantity?: unknown };
  return (
    Number.isInteger(quantity) &&
    (quantity as number) >= 1 &&
    !!plan &&
    typeof plan === "object" &&
    typeof plan.code === "string" &&
    typeof plan.coverageName === "string" &&
    typeof plan.coverageKey === "string" &&
    (plan.kind === "country" || plan.kind === "region") &&
    typeof plan.dataMb === "number" &&
    Number.isFinite(plan.dataMb) &&
    typeof plan.days === "number" &&
    Number.isFinite(plan.days) &&
    typeof plan.daily === "boolean" &&
    typeof plan.priceCents === "number" &&
    Number.isFinite(plan.priceCents) &&
    typeof plan.currency === "string"
  );
}
const KEY = "atc-esim-cart-v1";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(KEY) || "[]");
      // Keep only entries in the current shape, merging repeats of a plan. A
      // damaged or old-format cart must never break the site; bad entries are dropped.
      const merged = new Map<string, CartLine>();
      for (const l of Array.isArray(saved) ? saved.filter(isCartLine) : []) {
        const prev = merged.get(l.plan.code);
        merged.set(l.plan.code, { plan: l.plan, quantity: Math.min(MAX_QTY_PER_LINE, (prev?.quantity ?? 0) + l.quantity) });
      }
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from storage once on mount
      setLines([...merged.values()].slice(0, MAX_LINES));
    } catch {
      /* storage unavailable */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(lines));
    } catch {
      /* storage unavailable */
    }
  }, [lines, ready]);

  const add = useCallback((plan: CartPlan) => {
    setLines((prev) => {
      const existing = prev.find((l) => l.plan.code === plan.code);
      if (existing) {
        return prev.map((l) =>
          l.plan.code === plan.code ? { ...l, quantity: Math.min(MAX_QTY_PER_LINE, l.quantity + 1) } : l,
        );
      }
      if (prev.length >= MAX_LINES) return prev;
      return [...prev, { plan, quantity: 1 }];
    });
  }, []);

  const setQuantity = useCallback((code: string, quantity: number) => {
    setLines((prev) =>
      prev.map((l) => (l.plan.code === code ? { ...l, quantity: Math.max(1, Math.min(MAX_QTY_PER_LINE, quantity)) } : l)),
    );
  }, []);

  const remove = useCallback((code: string) => setLines((prev) => prev.filter((l) => l.plan.code !== code)), []);
  const clear = useCallback(() => setLines([]), []);
  const refresh = useCallback(
    (current: Record<string, CartPlan>) =>
      setLines((prev) => prev.map((l) => (current[l.plan.code] ? { ...l, plan: current[l.plan.code] } : l))),
    [],
  );

  const value = useMemo<CartState>(
    () => ({
      lines,
      ready,
      count: lines.reduce((n, l) => n + l.quantity, 0),
      subtotalCents: lines.reduce((n, l) => n + l.quantity * l.plan.priceCents, 0),
      add,
      setQuantity,
      remove,
      clear,
      refresh,
    }),
    [lines, ready, add, setQuantity, remove, clear, refresh],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartState {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
