"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";

export function FindEsimForm() {
  const router = useRouter();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/orders/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber: form.get("orderNumber"), email: form.get("email") }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error || "Something went wrong. Please try again.");
      router.push(data.url);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const input =
    "mt-1.5 w-full rounded-xl border border-line bg-paper px-4 py-3 text-base outline-none focus:border-brand focus:bg-card focus:ring-4 focus:ring-brand/10";

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <div>
        <label htmlFor={`${id}-order`} className="text-sm font-medium">
          Order number
        </label>
        <input
          id={`${id}-order`}
          name="orderNumber"
          required
          placeholder="ALL-ORD000123"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          className={`${input} font-mono uppercase placeholder:normal-case`}
        />
      </div>
      <div>
        <label htmlFor={`${id}-email`} className="text-sm font-medium">
          Email you paid with
        </label>
        <input id={`${id}-email`} name="email" type="email" required autoComplete="email" className={input} />
      </div>
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-xl bg-brand px-5 py-3.5 font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
      >
        {busy ? "Looking up your order…" : "Find My eSIM"}
      </button>
    </form>
  );
}
