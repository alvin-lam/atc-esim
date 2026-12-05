"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";

export function FindEsimForm() {
  const router = useRouter();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/orders/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber: form.get("orderNumber"), email: form.get("email"), agreed }),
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
          Order number or ICCID
        </label>
        <input
          id={`${id}-order`}
          name="orderNumber"
          required
          placeholder="ALL-ORD000123 or 8932…"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          aria-describedby={`${id}-iccid-help`}
          className={`${input} font-mono uppercase placeholder:normal-case`}
        />
        <details id={`${id}-iccid-help`} className="group mt-2 rounded-xl bg-paper px-4 py-3 text-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-medium text-brand [&::-webkit-details-marker]:hidden">
            How to find your ICCID
            <span aria-hidden className="text-lg leading-none transition-transform group-open:rotate-45">
              +
            </span>
          </summary>
          <div className="mt-3 space-y-2.5 text-muted">
            <p>
              The ICCID is the 18 to 22 digit number of your eSIM. It usually starts with 89. Use it if you can&apos;t
              find your order number.
            </p>
            <p>
              <strong className="font-medium text-ink">iPhone:</strong> Settings &gt; General &gt; About. Scroll down to
              your Travel line and look for ICCID. Touch and hold the number to copy it.
            </p>
            <p>
              <strong className="font-medium text-ink">Samsung:</strong> Settings &gt; About phone &gt; Status
              information &gt; SIM card status, then choose the Travel eSIM.
            </p>
            <p>
              <strong className="font-medium text-ink">Pixel and other Android phones:</strong> Settings &gt; About
              phone &gt; SIM status, then choose the Travel eSIM. Some phones don&apos;t show the ICCID; use your order
              number instead.
            </p>
            <p>
              <strong className="font-medium text-ink">Saved the eSIM image?</strong> The ICCID is printed on it, next to the order number.
            </p>
            <p>Spaces are fine. Enter only the digits you see.</p>
          </div>
        </details>
      </div>
      <div>
        <label htmlFor={`${id}-email`} className="text-sm font-medium">
          Email you paid with
        </label>
        <input id={`${id}-email`} name="email" type="email" required autoComplete="email" className={input} />
      </div>
      <label className="flex cursor-pointer items-start gap-2.5 text-sm">
        <input
          type="checkbox"
          name="agreed"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="mt-0.5 size-5 shrink-0 accent-brand"
        />
        <span className="text-muted">
          I agree to the{" "}
          <Link href="/terms" target="_blank" className="font-medium text-brand underline underline-offset-2">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" target="_blank" className="font-medium text-brand underline underline-offset-2">
            Privacy Policy
          </Link>
          .
        </span>
      </label>
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy || !agreed}
        className="w-full rounded-xl bg-brand px-5 py-3.5 font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? "Looking up your order…" : "Find My eSIM"}
      </button>
    </form>
  );
}
