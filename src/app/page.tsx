import Image from "next/image";
import Link from "next/link";
import {
  ContinentBoxes,
  type ContinentGroup,
} from "@/components/continent-boxes";
import { CONTINENTS, OTHER_CONTINENT } from "@/lib/continents";
import countries from "i18n-iso-countries";
import { getCatalog, isGlobalRegion, POPULAR } from "@/lib/catalog";
import { flagEmoji, formatPrice } from "@/lib/format";
import {
  DestinationSearch,
  type SearchEntry,
} from "@/components/destination-search";
import { JsonLd } from "@/components/json-ld";
import { SITE_NAME, STORE_NAME, SUPPORT_EMAIL } from "@/lib/config";
import { pageMeta, SITE_URL } from "@/lib/seo";

export async function generateMetadata() {
  // Lead with the headline and include the live lowest price.
  const { plans } = await getCatalog();
  const from = formatPrice(Math.min(...plans.map((p) => p.priceCents)));
  return pageMeta({
    title: SITE_NAME,
    description: `Buy a travel eSIM before you travel. Plans for 170+ countries and territories from ${from}. Scan the QR code, switch it on when you arrive and get online.`,
    path: "/",
    absoluteTitle: true,
  });
}

const siteJsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: STORE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/logo.png`,
    ...(SUPPORT_EMAIL ? { email: SUPPORT_EMAIL } : {}),
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_URL,
  },
];

/** Rebuild this page from the catalog at most once an hour. */
export const revalidate = 3600;

export default async function Home() {
  const { destinations, regions, plans } = await getCatalog();
  // Worldwide plans get their own section; the rest are regional.
  const globalRegions = regions
    .filter(isGlobalRegion)
    .sort((a, b) => a.countryCount - b.countryCount);
  const regionalOnly = regions.filter((r) => !isGlobalRegion(r));
  // Group regional plans by continent; anything new from ROAM goes to "More regions".
  const placed = new Set(CONTINENTS.flatMap((c) => c.slugs));
  const leftover = regionalOnly.filter((r) => !placed.has(r.slug));
  const continentGroups: ContinentGroup[] = [
    ...CONTINENTS.map((c) => ({
      name: c.name,
      icon: c.icon,
      regions: c.slugs.flatMap((s) => regionalOnly.filter((r) => r.slug === s)),
    })),
    { ...OTHER_CONTINENT, regions: leftover },
  ].filter((g) => g.regions.length > 0);

  const entries: SearchEntry[] = [
    ...destinations.map((d) => ({
      href: `/country/${d.code.toLowerCase()}`,
      label: d.name,
      code: d.code,
      // "BQ-BO" (Bonaire) and similar use their country's codes: BQ / BES.
      code3: countries.alpha2ToAlpha3(d.code.slice(0, 2)),
      fromCents: d.fromCents,
    })),
    ...regions.map((r) => ({
      href: `/region/${r.slug}`,
      label: r.name,
      fromCents: r.fromCents,
      hint: `${r.countryCount} countries`,
    })),
  ];
  const popular = POPULAR.map((c) =>
    destinations.find((d) => d.code === c),
  ).filter((d) => d !== undefined);
  const lowest = Math.min(...plans.map((p) => p.priceCents));

  return (
    <>
      <JsonLd data={siteJsonLd} />
      <section className="relative mx-auto max-w-6xl px-4 pt-14 pb-12 sm:px-6 sm:pt-20">
        {/* Decorative artwork in the space beside the headline. Hidden below
            xl so it never crowds the headline or search on smaller screens. */}
        <Image
          src="/hero-esim.png"
          alt=""
          width={300}
          height={300}
          sizes="300px"
          className="pointer-events-none absolute top-1/2 right-6 hidden -translate-y-1/2 rotate-[4deg] drop-shadow-[0_20px_28px_rgba(14,90,75,0.28)] select-none xl:block"
        />
        {/* Each half stays whole. Under 380 px the halves stack, so the pill fits the text. */}
        <p className="mb-4 inline-flex flex-wrap gap-x-1 rounded-full bg-brand-soft px-3 py-1 text-sm font-medium text-brand max-[379px]:flex-col max-[379px]:rounded-2xl">
          <span className="whitespace-nowrap">
            {destinations.length} Countries and Territories
            <span className="max-[379px]:hidden"> ·</span>
          </span>
          <span className="whitespace-nowrap">
            plans from {formatPrice(lowest)}
          </span>
        </p>
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
          Arrive connected.
          <br />
          Skip the roaming bill.
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-muted">
          Buy a travel eSIM before you travel.
          <br />
          Scan the QR code, switch it on when you arrive, and you&apos;re online
          on a local network.
        </p>
        <div className="mt-8">
          <DestinationSearch
            entries={entries}
            popular={popular.slice(0, 6).map((d) => ({
              href: `/country/${d.code.toLowerCase()}`,
              label: d.name,
              code: d.code,
              fromCents: d.fromCents,
            }))}
            totalCount={destinations.length}
          />
        </div>
        <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
          <li className="flex items-center gap-1.5">
            <Check />
            QR code right after payment
          </li>
          <li className="flex items-center gap-1.5">
            <Check />
            Secure checkout by Stripe (card, Apple Pay, Google Pay)
          </li>
          <li className="flex items-center gap-1.5">
            <Check />
            <Link
              href="/contact"
              className="underline underline-offset-2 hover:text-ink"
            >
              Email support
            </Link>
          </li>
        </ul>
      </section>

      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-5 flex items-end justify-between">
          <h2 className="text-2xl font-semibold tracking-tight">
            Popular Destinations
          </h2>
          <Link
            href="/destinations"
            className="text-sm font-medium text-brand hover:underline"
          >
            All {destinations.length} Countries and Territories →
          </Link>
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {popular.map((d) => (
            <li key={d.code}>
              <Link
                href={`/country/${d.code.toLowerCase()}`}
                className="flex h-full items-center gap-3 rounded-2xl border border-line bg-card p-3 transition hover:-translate-y-0.5 hover:border-ink/25 motion-reduce:transition-none motion-reduce:hover:translate-y-0 hover:shadow-sm sm:p-4"
              >
                <span className="flag text-2xl sm:text-3xl">
                  {flagEmoji(d.code)}
                </span>
                <span className="min-w-0">
                  <span className="block leading-snug font-medium">
                    {d.name}
                  </span>
                  <span className="text-sm text-muted">
                    from {formatPrice(d.fromCents)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section
        id="regions"
        className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-16 sm:px-6"
      >
        <h2 className="text-2xl font-semibold tracking-tight">
          Regional Plans
        </h2>
        <p className="mt-1 text-muted">One eSIM for the whole trip.</p>
        <ContinentBoxes groups={continentGroups} />
      </section>

      {globalRegions.length > 0 && (
        <section
          id="global"
          className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-16 sm:px-6"
        >
          <h2 className="text-2xl font-semibold tracking-tight">
            Global Plans
          </h2>
          <p className="mt-1 text-muted">
            One eSIM that works across 100+ countries. Made for multi-stop
            trips.
          </p>
          <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {globalRegions.map((r) => {
              const withVoice = plans.some(
                (p) =>
                  p.kind === "region" && p.coverageKey === r.slug && p.voice,
              );
              return (
                <li key={r.slug}>
                  <Link
                    href={`/region/${r.slug}`}
                    className="flex h-full flex-col gap-3 rounded-2xl border border-brand/20 bg-brand-soft p-5 transition hover:border-brand/50 hover:shadow-sm"
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 font-semibold">
                          <span aria-hidden className="flag text-xl">
                            🌍
                          </span>
                          <span className="truncate">{r.name}</span>
                        </span>
                        <span className="mt-1 block text-sm text-muted">
                          {r.countryCount} countries · {r.planCount}{" "}
                          {r.planCount === 1 ? "plan" : "plans"}
                        </span>
                      </span>
                      <span className="shrink-0 text-right text-sm text-muted">
                        from
                        <span className="block text-lg font-semibold text-ink">
                          {formatPrice(r.fromCents)}
                        </span>
                      </span>
                    </span>
                    {withVoice && (
                      <span className="w-fit rounded-full bg-card px-2.5 py-1 text-xs font-medium text-brand">
                        Includes calls &amp; SMS
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section
        id="how"
        className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-16 sm:px-6"
      >
        <h2 className="text-2xl font-semibold tracking-tight">How It Works</h2>
        <ol className="mt-5 grid gap-4 md:grid-cols-3">
          {[
            [
              "Pick a plan",
              "Choose your destination, data and number of days. Pay securely with card, Apple Pay or Google Pay.",
            ],
            [
              "Install in a minute",
              "Your QR code appears right after payment. Scan it, or tap Install on iPhone or Android.",
            ],
            [
              "Switch on when you land",
              "Turn on the eSIM line and data roaming at your destination. Keep your usual number for calls.",
            ],
          ].map(([title, text], i) => (
            <li
              key={title}
              className="rounded-2xl border border-line bg-card p-6"
            >
              <span className="grid size-8 place-items-center rounded-full bg-brand text-sm font-semibold text-white">
                {i + 1}
              </span>
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

/** Small green tick for the trust row under the search. */
function Check() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 20 20"
      className="size-4 shrink-0 text-brand"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
    >
      <path
        d="m4.5 10.5 3.5 3.5 7.5-8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
