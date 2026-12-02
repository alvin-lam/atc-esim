"use client";

import { useMemo, useState } from "react";

type Source = { label: string; href: string };

/**
 * Phones that support eSIM, from each maker's own eSIM support page (see
 * `source`). Support can vary by the country or carrier a phone was sold by,
 * so the page tells visitors to confirm in their phone's settings. Review this
 * list when new phones launch.
 */
const DEVICES: Record<string, { models: string[]; note?: string; source?: Source }> = {
  Apple: {
    models: [
      "iPhone 18 Pro, 18 Pro Max, Duo",
      "iPhone 17, 17 Pro, 17 Pro Max, 17e, Air",
      "iPhone 16, 16 Plus, 16 Pro, 16 Pro Max, 16e",
      "iPhone 15, 15 Plus, 15 Pro, 15 Pro Max",
      "iPhone 14, 14 Plus, 14 Pro, 14 Pro Max",
      "iPhone 13 series, iPhone 12 series, iPhone 11 series",
      "iPhone SE (2nd and 3rd generation), iPhone XS, XS Max, XR",
      "iPad models with Wi-Fi + Cellular from 2018 onward",
    ],
    note: "In mainland China, only iPhone 18 Pro, iPhone 18 Pro Max, iPhone Duo, iPhone 17e and iPhone Air support eSIM. In Hong Kong and Macao, some iPhone models use two physical SIM cards instead.",
    source: { label: "Apple: Set up eSIM on iPhone", href: "https://support.apple.com/en-us/118669" },
  },
  Google: {
    models: [
      "Pixel 10, 10 Pro, 10 Pro XL, 10 Pro Fold, 10a",
      "Pixel 9 series",
      "Pixel 8 series",
      "Pixel 7 series",
      "Pixel 6 series",
      "Pixel 4, 4a, 5, 5a",
      "Pixel 3a (not Verizon or Japan models)",
    ],
    note: "Google says all Pixel 4 and later phones work with eSIM. Older Pixels depend on where they were bought.",
    source: { label: "Google: Use eSIM on Pixel", href: "https://support.google.com/pixelphone/answer/7086887" },
  },
  Samsung: {
    models: [
      "Galaxy S26, S26+, S26 Ultra, S26 FE",
      "Galaxy S25, S25+, S25 Ultra, S25 Edge, S25 FE",
      "Galaxy S24, S24+, S24 Ultra, S24 FE",
      "Galaxy S23, S23+, S23 Ultra, S23 FE",
      "Galaxy S22 series, S21 series, S20 series",
      "Galaxy Z Fold8 Ultra, Z Fold8, Z Flip8, Z TriFold",
      "Galaxy Z Fold7, Z Flip7, Z Flip7 FE, Z Fold6, Z Flip6",
      "Galaxy Z Fold5, Z Flip5, Z Fold4, Z Flip4, Z Fold3, Z Flip3, Z Fold2, Z Flip, Fold",
      "Galaxy A57, A56, A37",
      "Galaxy A55, A54, A36, A35 (Europe, North America and Korea; A54 also Japan)",
      "Galaxy A27, A26, A17 5G, A16 5G (North America only)",
      "Galaxy A25 5G, A23 5G (Japan only)",
      "Galaxy XCover7 Pro, XCover7, XCover6 Pro (XCover6 Pro: North America only)",
      "Galaxy Tab S11, S10, S9 series and Tab S10 FE, S9 FE (cellular models)",
    ],
    note: "Samsung notes that eSIM may not work on a listed model, depending on the country it was sold in.",
    source: {
      label: "Samsung: Galaxy eSIM and supported carriers",
      href: "https://www.samsung.com/uk/support/mobile-devices/galaxy-esim-and-supported-network-carriers/",
    },
  },
  Other: {
    models: ["Motorola Razr and Edge (recent models)", "OnePlus 11 and newer (some regions)", "Xiaomi 13 and newer (some regions)", "Huawei P40 and Mate 40 Pro"],
  },
};

/** Brand words add nothing to a search within a brand ("iPhone 15 Pro" = "15 Pro"). */
const BRAND_WORDS = new Set(["apple", "iphone", "ipad", "google", "pixel", "samsung", "galaxy"]);
/** Model variants covered by a line that names a whole series ("Pixel 9 series"). */
const VARIANT_WORDS = new Set(["pro", "max", "plus", "ultra", "mini", "xl", "fe", "edge", "fold", "flip", "a", "e"]);

/** Lowercase words, with letters and digits split apart so "Flip6" matches "Flip 6" and "S24" matches "s 24". */
const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/([a-z])(\d)|(\d)([a-z])/g, "$1$3 $2$4")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/**
 * True when every word the visitor typed appears in the line, so "iPhone 15 Pro"
 * and "Galaxy S24 Ultra" both match. Brand words are ignored, and on lines that
 * cover a whole series, variant words like "Pro" or "Ultra" are optional.
 */
function matches(line: string, query: string): boolean {
  const lineWords = words(line);
  const seriesLine = /\bseries\b|all models/i.test(line);
  const typed = words(query).filter((w) => !BRAND_WORDS.has(w));
  const brandOnly = typed.length === 0;
  return (
    brandOnly ||
    typed.every(
      (w) => lineWords.some((lw) => lw === w || lw.startsWith(w)) || (seriesLine && VARIANT_WORDS.has(w)),
    )
  );
}

const PLACEHOLDER: Record<string, string> = { Apple: "iPhone 17 Pro", Google: "Pixel 9", Samsung: "Galaxy S25", Other: "Razr" };

export function DeviceChecker() {
  const [brand, setBrand] = useState("Apple");
  const [q, setQ] = useState("");
  const device = DEVICES[brand];
  const models = useMemo(
    () => device.models.filter((m) => matches(m, q)),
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
        placeholder={`Search ${brand} models, e.g. ${PLACEHOLDER[brand] ?? "Razr"}`}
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
      {device.source && (
        <p className="mt-3 text-xs text-muted">
          Source:{" "}
          <a href={device.source.href} target="_blank" rel="noopener" className="text-brand underline underline-offset-2">
            {device.source.label}
          </a>
        </p>
      )}
    </div>
  );
}
