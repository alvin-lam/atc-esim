import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  FORMER_ANTILLES,
  getCatalog,
  getPlan,
  isGlobalRegion,
  SERVED_BY,
} from "@/lib/catalog";
import {
  flagEmoji,
  formatData,
  formatDays,
  formatPrice,
  IP_ROUTE_LABEL,
} from "@/lib/format";
import { IpRouteNote } from "@/components/ip-route-note";
import { AddToCart } from "@/components/add-to-cart";
import { BuyBar } from "@/components/buy-bar";
import { toCartPlan } from "@/components/plan-card";
import { JsonLd } from "@/components/json-ld";
import { CoverageMap } from "@/components/coverage-map";
import { countrySvg } from "@/lib/coverage-map";
import { planSeo } from "@/lib/seo-content";
import { pageMeta } from "@/lib/seo";

/** Rebuild this page from the catalog at most once an hour. */
export const revalidate = 3600;

export async function generateStaticParams() {
  const { plans } = await getCatalog();
  return plans.slice(0, 1).map((p) => ({ code: p.code }));
}

export async function generateMetadata({
  params,
}: PageProps<"/plan/[code]">): Promise<Metadata> {
  const { code } = await params;
  const seo = await planSeo(code);
  return seo ? pageMeta(seo) : { title: "Not found", robots: { index: false } };
}

export default async function PlanPage({ params }: PageProps<"/plan/[code]">) {
  const { code } = await params;
  const plan = await getPlan(code);
  if (!plan) notFound();
  const seo = await planSeo(code);
  // Country plans show a map of the country, unless it is too small for the
  // map data to draw (the Maldives).
  const countryMap =
    plan.kind === "country" &&
    (await countrySvg({ code: plan.coverageKey, name: plan.coverageName })) !==
      null;

  const back =
    plan.kind === "country"
      ? {
          href: `/country/${plan.coverageKey.toLowerCase()}`,
          label: plan.coverageName,
        }
      : { href: `/region/${plan.coverageKey}`, label: plan.coverageName };

  // Italy plans also work in San Marino and Vatican City, which have their own pages.
  const alsoIn =
    plan.kind === "country"
      ? Object.entries(SERVED_BY)
          .filter(([, s]) => s.via === plan.coverageKey)
          .map(([c, s]) => ({ code: c, name: s.name }))
      : [];
  const alsoNames = alsoIn.map((s) => s.name).join(" and ");
  // Plans covering the former Netherlands Antilles list its five islands separately.
  const antilles = FORMER_ANTILLES.filter((s) =>
    plan.countries.some((c) => c.code === s.code),
  );

  const facts: [string, string][] = [
    ["Data", formatData(plan.dataMb, plan.daily)],
    ["Validity", formatDays(plan.days)],
    ["Speed", plan.speed],
    [
      "Coverage",
      plan.kind === "country"
        ? alsoIn.length
          ? `${plan.coverageName}, plus ${alsoNames}`
          : plan.coverageName
        : `${plan.countries.length} countries`,
    ],
    ["Activation", "Starts when you connect at your destination"],
    ...(plan.ipRoute
      ? ([["Internet exit", IP_ROUTE_LABEL[plan.ipRoute]]] as [
          string,
          string,
        ][])
      : []),
    ["Plan code", plan.code],
  ];
  if (plan.voice) {
    facts.splice(2, 0, [
      "Calls & SMS",
      `${plan.voice.outboundMinutes} min out · ${plan.voice.inboundMinutes} min in · ${plan.voice.smsCount} SMS`,
    ]);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      {seo && <JsonLd data={seo.jsonLd} />}
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href={back.href} className="hover:text-ink">
          {back.label}
        </Link>{" "}
        / {formatData(plan.dataMb, plan.daily)}, {formatDays(plan.days)}
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div>
          <p className="flex items-center gap-2 text-muted">
            <span className="flag text-2xl">
              {plan.kind === "country" ? flagEmoji(plan.coverageKey) : "🌐"}
            </span>
            {plan.coverageName}
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">
            {formatData(plan.dataMb, plan.daily)} for {formatDays(plan.days)}
          </h1>
          {plan.daily && (
            <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Daily plan: you get {formatData(plan.dataMb)} of high-speed data
              for {formatDays(plan.days)}.
            </p>
          )}

          <dl className="mt-8 divide-y divide-line rounded-2xl border border-line bg-card">
            {facts.map(([k, v]) => (
              <div
                key={k}
                className="flex justify-between gap-4 px-5 py-3.5 text-sm"
              >
                <dt className="text-muted">{k}</dt>
                <dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>

          {plan.ipRoute && (
            <div className="mt-6">
              <IpRouteNote
                countryCode={plan.coverageKey}
                countryName={plan.coverageName}
              />
            </div>
          )}

          {plan.kind === "region" && (
            <section>
              <h2 className="mt-10 text-lg font-semibold">Where it works</h2>
              <p className="mt-1 mb-3 text-sm text-muted">
                {isGlobalRegion({ name: plan.coverageName })
                  ? `One eSIM for ${plan.countries.length} countries worldwide, in green.`
                  : `One eSIM for all ${plan.countries.length} countries in green.`}{" "}
                Zoom in for small islands.
              </p>
              <CoverageMap
                src={`/plan/${plan.code}/coverage.svg`}
                covered={plan.countries.map((c) => ({
                  code: c.code,
                  name: c.name,
                }))}
                mode={
                  isGlobalRegion({ name: plan.coverageName }) ? "world" : "zoom"
                }
              />
            </section>
          )}

          {countryMap && (
            <section>
              <h2 className="mt-10 text-lg font-semibold">Where it works</h2>
              <p className="mt-1 mb-3 text-sm text-muted">
                This eSIM works in {plan.coverageName}, shown in green.
              </p>
              <CoverageMap
                src={`/plan/${plan.code}/coverage.svg`}
                covered={[{ code: plan.coverageKey, name: plan.coverageName }]}
                mode="zoom"
                alt={`Map of ${plan.coverageName} and its neighbors`}
                single
              />
            </section>
          )}

          <h2 className="mt-10 text-lg font-semibold">Networks</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {plan.countries.map((c) => (
              <li key={c.code} className="rounded-xl bg-card px-4 py-3 text-sm">
                <span className="flag mr-1.5">{flagEmoji(c.code)}</span>
                <span className="font-medium">{c.name}</span>
                <span className="block pl-7 text-muted">
                  {c.operators.join(", ") || "Local partner networks"}
                </span>
              </li>
            ))}
          </ul>
          {alsoIn.length > 0 && (
            <p className="mt-3 text-sm text-muted">
              Also works in{" "}
              {alsoIn.map((s, i) => (
                <span key={s.code}>
                  {i > 0 && (i === alsoIn.length - 1 ? " and " : ", ")}
                  <Link
                    href={`/country/${s.code.toLowerCase()}`}
                    className="text-brand underline underline-offset-2"
                  >
                    {s.name}
                  </Link>
                </span>
              ))}
              , which use {plan.coverageName}&apos;s networks.
            </p>
          )}
          {antilles.length > 0 && (
            <p className="mt-3 text-sm text-muted">
              {antilles.map((s, i) => (
                <span key={s.code}>
                  {i > 0 && (i === antilles.length - 1 ? " and " : ", ")}
                  <Link
                    href={`/country/${s.code.toLowerCase()}`}
                    className="text-brand underline underline-offset-2"
                  >
                    {s.name}
                  </Link>
                </span>
              ))}{" "}
              were part of the former Netherlands Antilles. Our network partner
              still lists them as one area, so they share the network listed for
              it, and coverage can vary by island.
            </p>
          )}
        </div>

        <aside
          id="buy-box"
          className="h-fit rounded-2xl border border-line bg-card p-6 lg:sticky lg:top-24"
        >
          <p className="text-sm text-muted">Total (USD)</p>
          <p className="text-4xl font-semibold tracking-tight">
            {plan.compareAtCents && (
              <span className="mr-2 text-xl font-normal text-muted line-through">
                {formatPrice(plan.compareAtCents)}
              </span>
            )}
            {formatPrice(plan.priceCents, plan.currency)}
          </p>
          <div className="mt-6">
            <AddToCart plan={toCartPlan(plan)} size="lg" buyNow />
          </div>
          <ul className="mt-6 space-y-2 text-sm text-muted">
            <li>✓ QR code delivered instantly after payment</li>
            <li>
              ✓ Works on unlocked eSIM phones.{" "}
              <Link
                href="/compatibility"
                className="text-brand underline underline-offset-2"
              >
                Check yours
              </Link>
            </li>
            <li>✓ Your main SIM stays on for calls and texts</li>
          </ul>
        </aside>
      </div>
      <BuyBar
        plan={toCartPlan(plan)}
        title={`${plan.coverageName} · ${formatData(plan.dataMb, plan.daily)}, ${formatDays(plan.days)}`}
        price={formatPrice(plan.priceCents, plan.currency)}
        wasPrice={
          plan.compareAtCents ? formatPrice(plan.compareAtCents) : undefined
        }
        targetId="buy-box"
      />
    </div>
  );
}
