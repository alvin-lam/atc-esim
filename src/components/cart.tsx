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
};

const CartContext = createContext<CartState | null>(null);
const KEY = "atc-esim-cart-v1";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from storage once on mount
      if (Array.isArray(saved)) setLines(saved);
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
    }),
    [lines, ready, add, setQuantity, remove, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartState {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
