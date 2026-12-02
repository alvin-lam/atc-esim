"use client";

import { useMemo, useState } from "react";

/**
 * Phones that generally support eSIM. Support can vary by the country or
 * carrier a phone was sold by, so the page tells visitors to confirm in their
 * phone's settings. Review this list when new phones launch.
 */
const DEVICES: Record<string, { models: string[]; note?: string }> = {
  Apple: {
    models: [
      "iPhone 17, 17 Pro, 17 Pro Max, Air",
      "iPhone 16, 16 Plus, 16 Pro, 16 Pro Max, 16e",
      "iPhone 15, 15 Plus, 15 Pro, 15 Pro Max",
      "iPhone 14, 14 Plus, 14 Pro, 14 Pro Max",
      "iPhone 13 series, iPhone 12 series, iPhone 11 series",
      "iPhone SE (2nd and 3rd generation), iPhone XS, XS Max, XR",
      "iPad models with Wi-Fi + Cellular from 2018 onward",
    ],
    note: "iPhones sold in mainland China, and some sold in Hong Kong and Macao, don't support eSIM.",
  },
  Google: {
    models: ["Pixel 10 series", "Pixel 9 series", "Pixel 8 series", "Pixel 7 series", "Pixel 6 series", "Pixel 4, 4a, 5, 5a", "Pixel 3 and 3 XL (some regions)"],
    note: "Some Pixel phones sold in Japan or by certain carriers don't support eSIM.",
  },
  Samsung: {
    models: [
      "Galaxy S25, S24, S23, S22, S21, S20 series",
      "Galaxy Z Fold and Z Flip (all models)",
      "Galaxy Note 20 series",
      "Galaxy A55, A54, A35 (some regions)",
    ],
    note: "eSIM support on Galaxy phones depends on the model and the country or carrier it was sold by.",
  },
  Other: {
    models: ["Motorola Razr and Edge (recent models)", "OnePlus 11 and newer (some regions)", "Xiaomi 13 and newer (some regions)", "Huawei P40 and Mate 40 Pro"],
  },
};

export function DeviceChecker() {
  const [brand, setBrand] = useState("Apple");
  const [q, setQ] = useState("");
  const device = DEVICES[brand];
  const models = useMemo(
    () => device.models.filter((m) => m.toLowerCase().includes(q.trim().toLowerCase())),
    [device, q],
  );

  return (
    <div className="rounded-2xl border border-line bg-card p-6">
      <div role="tablist" aria-label="Phone brand" className="flex flex-wrap gap-1.5">
        {Object.keys(DEVICES).map((b) => (
          <button
            key={b}
            role="tab"
            aria-selected={brand === b}
            type="button"
            onClick={() => {
              setBrand(b);
              setQ("");
            }}
            className={`rounded-full border px-4 py-1.5 text-sm transition ${
              brand === b ? "border-ink bg-ink text-white" : "border-line bg-card text-muted hover:text-ink"
            }`}
          >
            {b}
          </button>
        ))}
      </div>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={`Search ${brand} models, e.g. ${brand === "Apple" ? "15 Pro" : brand === "Samsung" ? "S24" : "Pixel 8"}`}
        aria-label={`Search ${brand} models`}
        className="mt-4 w-full rounded-xl border border-line bg-paper px-4 py-3 outline-none focus:border-brand focus:bg-card focus:ring-4 focus:ring-brand/10"
      />
      <ul className="mt-4 divide-y divide-line">
        {models.map((m) => (
          <li key={m} className="flex items-start gap-3 py-2.5">
            <span aria-hidden className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-brand-soft text-xs text-brand">
              ✓
            </span>
            <span>{m}</span>
          </li>
        ))}
        {models.length === 0 && (
          <li className="py-3 text-sm text-muted">
            Not listed? Check your phone&apos;s settings using the steps below. That&apos;s the most reliable test.
          </li>
        )}
      </ul>
      {device.note && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{device.note}</p>}
    </div>
  );
}
