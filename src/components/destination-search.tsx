"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useMemo, useRef, useState } from "react";
import { flagEmoji, formatPrice } from "@/lib/format";

export type SearchEntry = {
  href: string;
  label: string;
  /** ISO 3166-1 alpha-2 country code, e.g. "JP". */
  code?: string;
  /** ISO 3166-1 alpha-3 country code, e.g. "JPN". */
  code3?: string;
  fromCents: number;
  hint?: string;
};

/** Other names people search for, keyed by country code. */
const ALIASES: Record<string, string[]> = {
  US: [
    "usa",
    "america",
    "united states of america",
    "new york",
    "los angeles",
    "hawaii",
  ],
  GB: [
    "uk",
    "england",
    "britain",
    "great britain",
    "scotland",
    "wales",
    "london",
  ],
  KR: ["korea", "seoul"],
  AE: ["uae", "dubai", "abu dhabi", "emirates"],
  CN: ["china", "beijing", "shanghai"],
  HK: ["hong kong"],
  TW: ["taiwan", "taipei"],
  VA: ["vatican", "holy see", "st peter's", "sistine chapel"],
  MO: ["macau", "macao"],
  RE: ["reunion"],
  BL: ["saint barthelemy", "st barts", "st barths"],
  KN: ["saint kitts", "saint kitts and nevis"],
  LC: ["saint lucia"],
  MF: ["saint martin"],
  VC: ["saint vincent", "saint vincent and the grenadines"],
  JP: ["tokyo", "osaka", "kyoto"],
  FR: ["paris"],
  IT: ["rome", "milan", "venice"],
  ES: ["madrid", "barcelona"],
  TH: ["bangkok", "phuket"],
  TR: ["turkiye", "istanbul"],
  CZ: ["czechia", "prague"],
  NL: ["holland", "amsterdam"],
  CI: ["ivory coast"],
  MK: ["macedonia"],
  CD: ["democratic republic of the congo", "dr congo", "drc", "kinshasa"],
  CG: ["republic of the congo", "congo-brazzaville", "brazzaville"],
  SZ: ["swaziland"],
  DE: ["berlin", "munich"],
  MX: ["cancun", "mexico city"],
  ID: ["bali", "jakarta"],
  VN: ["viet nam", "hanoi", "ho chi minh"],
  AU: ["sydney", "melbourne"],
  SG: ["singapore"],
  CW: ["curacao", "netherlands antilles", "antilles", "willemstad"],
  SX: ["sint maarten", "saint maarten", "saint martin", "st martin"],
  VG: ["bvi", "virgin islands", "tortola", "virgin gorda"],
  "BQ-BO": ["bonaire", "caribbean netherlands"],
  "BQ-SA": ["caribbean netherlands"],
  "BQ-SE": [
    "sint eustatius",
    "saint eustatius",
    "statia",
    "caribbean netherlands",
  ],
};

const MAX_RESULTS = 8;

/** Former country codes still searched for, and the places they now lead to. */
const OLD_CODES: Record<string, string[]> = {
  an: ["CW", "SX", "BQ-BO", "BQ-SA", "BQ-SE"], // Netherlands Antilles
  ant: ["CW", "SX", "BQ-BO", "BQ-SA", "BQ-SE"],
};

/** True when the term is this entry's country code: "JP", "JPN", or "BQ" / "BES" for Bonaire ("BQ-BO"). */
function codeMatches(entry: SearchEntry, t: string): boolean {
  if (!entry.code) return false;
  const code = norm(entry.code);
  return (
    code === t ||
    code.split("-")[0] === t ||
    (!!entry.code3 && norm(entry.code3) === t) ||
    (OLD_CODES[t]?.includes(entry.code) ?? false)
  );
}

/** Lowercase and strip accents so "Türkiye" matches "turkiye". */
function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\./g, "")
    .toLowerCase()
    .trim();
}

type Match = { entry: SearchEntry; score: number; via?: string };

function search(entries: SearchEntry[], term: string): Match[] {
  const t = norm(term);
  if (!t) return [];
  const matches: Match[] = [];
  for (const entry of entries) {
    const label = norm(entry.label);
    const aliases = entry.code ? (ALIASES[entry.code] ?? []) : [];
    let m: Match | null = null;
    // An exact country code ("DE", "JPN") or an exact alias ("uk", "usa") is the
    // clearest signal, so it ranks above names that merely start with the term.
    if (codeMatches(entry, t))
      m = {
        entry,
        score: -2,
        via: `Country code ${term.trim().toUpperCase()}`,
      };
    else if (label === t) m = { entry, score: -2 };
    else if (aliases.some((a) => norm(a) === t))
      m = { entry, score: -1, via: aliases.find((a) => norm(a) === t) };
    else if (label.startsWith(t)) m = { entry, score: 0 };
    else {
      const alias = aliases.find((a) => norm(a).startsWith(t));
      if (alias) m = { entry, score: 1, via: alias };
      else if (label.split(/[\s&(),-]+/).some((w) => w.startsWith(t)))
        m = { entry, score: 2 };
      else if (label.includes(t)) m = { entry, score: 3 };
    }
    if (m) matches.push(m);
  }
  return matches
    .sort(
      (a, b) => a.score - b.score || a.entry.label.localeCompare(b.entry.label),
    )
    .slice(0, MAX_RESULTS);
}

/** Bolds the part of the label that matches the search term. */
function Highlight({ text, term }: { text: string; term: string }) {
  const t = norm(term);
  const i = t ? norm(text).indexOf(t) : -1;
  // Only highlight when lengths line up (accent stripping can shift positions).
  if (i < 0 || norm(text).length !== text.length) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="bg-transparent font-semibold text-brand">
        {text.slice(i, i + t.length)}
      </mark>
      {text.slice(i + t.length)}
    </>
  );
}

export function DestinationSearch({
  entries,
  popular,
  allHref = "/destinations",
  totalCount,
}: {
  entries: SearchEntry[];
  /** Shown when the box is focused but empty. */
  popular: SearchEntry[];
  allHref?: string;
  totalCount: number;
}) {
  const router = useRouter();
  const id = useId();
  const listId = `${id}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const term = q.trim();
  const matches = useMemo<Match[]>(
    () =>
      term
        ? search(entries, term)
        : popular.map((entry) => ({ entry, score: 0 })),
    [term, entries, popular],
  );

  function go(entry: SearchEntry | undefined) {
    if (!entry) return;
    setOpen(false);
    router.push(entry.href);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (matches.length ? (i + 1) % matches.length : -1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      setActive((i) =>
        matches.length ? (i <= 0 ? matches.length - 1 : i - 1) : -1,
      );
    } else if (e.key === "Enter") {
      // Enter with nothing highlighted goes to the best match.
      if (open && matches.length && term) {
        e.preventDefault();
        go(matches[active >= 0 ? active : 0].entry);
      } else if (open && active >= 0) {
        e.preventDefault();
        go(matches[active].entry);
      }
    } else if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        setOpen(false);
        setActive(-1);
      } else setQ("");
    }
  }

  const showList = open && (matches.length > 0 || term.length > 0);
  const activeId = active >= 0 ? `${id}-opt-${active}` : undefined;

  return (
    <div className="relative w-full max-w-xl">
      <label htmlFor={id} className="sr-only">
        Where are you going?
      </label>
      <div className="relative">
        <svg
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-muted"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          placeholder="Where to? Try Japan or Europe"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="go"
          className="w-full rounded-2xl border border-line bg-card py-4 pr-12 pl-13 text-base shadow-sm outline-none placeholder:text-muted focus:border-brand focus:ring-4 focus:ring-brand/10"
        />
        {q && (
          <button
            type="button"
            aria-label="Clear search"
            // Keep focus in the input so the suggestions stay open.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setQ("");
              setActive(-1);
              inputRef.current?.focus();
            }}
            className="absolute top-1/2 right-3 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-paper hover:text-ink"
          >
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>

      {showList && (
        <div
          className="absolute z-20 mt-2 w-full overflow-hidden rounded-2xl border border-line bg-card shadow-lg"
          // Clicking inside the list must not blur the input before the click lands.
          onMouseDown={(e) => e.preventDefault()}
        >
          <p className="px-5 pt-3 pb-1 text-xs font-medium tracking-wide text-muted uppercase">
            {term
              ? matches.length
                ? "Suggestions"
                : "No matches"
              : "Popular Destinations"}
          </p>
          <ul id={listId} role="listbox" aria-label="Destinations">
            {matches.map(({ entry, via }, i) => (
              <li
                key={entry.href}
                id={`${id}-opt-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                onClick={() => go(entry)}
                className={`flex cursor-pointer items-center gap-3 px-5 py-3 ${i === active ? "bg-brand-soft" : ""}`}
              >
                <span className="flag text-xl">
                  {entry.code ? flagEmoji(entry.code) : "🌐"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 block leading-snug font-medium">
                    <Highlight text={entry.label} term={term} />
                  </span>
                  {(via || entry.hint) && (
                    <span className="block truncate text-xs text-muted">
                      {via
                        ? via.startsWith("Country code")
                          ? via
                          : `Matches "${via}"`
                        : entry.hint}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-sm text-muted">
                  from {formatPrice(entry.fromCents)}
                </span>
              </li>
            ))}
          </ul>
          {term && matches.length === 0 && (
            <p className="px-5 pb-3 text-sm text-muted">
              We couldn&apos;t find &ldquo;{term}&rdquo;. Try a country name, or
              browse all destinations.
            </p>
          )}
          <Link
            href={allHref}
            className="block border-t border-line px-5 py-3 text-sm font-medium text-brand hover:bg-paper"
          >
            See all {totalCount} destinations →
          </Link>
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {open && term
          ? `${matches.length} suggestion${matches.length === 1 ? "" : "s"} available`
          : ""}
      </p>
    </div>
  );
}
