import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  FORMER_ANTILLES,
  getCountryPlans,
  networksByPlanGroup,
  POPULAR,
} from "@/lib/catalog";
import { flagEmoji } from "@/lib/format";
import { PlanGrid } from "@/components/plan-grid";
import { IpRouteNote } from "@/components/ip-route-note";
import { JsonLd } from "@/components/json-ld";
import { countrySeo } from "@/lib/seo-content";
import { CoverageMap } from "@/components/coverage-map";
import { countrySvg } from "@/lib/coverage-map";
import { pageMeta } from "@/lib/seo";

/** Rebuild this page from the catalog at most once an hour. */
export const revalidate = 3600;

export async function generateStaticParams() {
  return POPULAR.slice(0, 4).map((c) => ({ code: c.toLowerCase() }));
}

export async function generateMetadata({
  params,
}: PageProps<"/country/[code]">): Promise<Metadata> {
  const { code } = await params;
  const seo = await countrySeo(code);
  return seo ? pageMeta(seo) : { title: "Not found", robots: { index: false } };
}

export default async function CountryPage({
  params,
}: PageProps<"/country/[code]">) {
  const { code } = await params;
  const { name, local, regional, via, alsoServes } =
    await getCountryPlans(code);
  if (!name || (local.length === 0 && regional.length === 0)) notFound();

  const operators = [
    ...new Set(local.flatMap((p) => p.countries[0]?.operators ?? [])),
  ];
  const seo = await countrySeo(code);
  const upper = code.toUpperCase();
  const formerAntilles = FORMER_ANTILLES.some((s) => s.code === upper);
  // Some places are too small for the map data to draw (see countrySvg).
  const hasMap = (await countrySvg({ code: upper, name })) !== null;
  const antillesNetworks = formerAntilles
    ? networksByPlanGroup(regional, upper)
    : "";

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      {seo && <JsonLd data={seo.jsonLd} />}
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/destinations" className="hover:text-ink">
          Destinations
        </Link>{" "}
        / {name}
      </nav>
      <header className="mt-4 flex items-center gap-4">
        <span className="flag text-5xl">{flagEmoji(code.toUpperCase())}</span>
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            {name} eSIM
          </h1>
          {operators.length > 0 && (
            <p className="mt-1 text-muted">
              Networks: {operators.slice(0, 4).join(", ")}
            </p>
          )}
        </div>
      </header>

      <section className="mt-10">
        <h2 className="text-xl font-semibold tracking-tight">
          Plans for {name}
        </h2>
        {formerAntilles && (
          <div className="mt-3 mb-5 rounded-2xl border border-line bg-card p-4 text-sm leading-relaxed">
            <p className="font-medium">
              {name} was part of the former Netherlands Antilles
            </p>
            <p className="mt-1 text-muted">
              The Netherlands Antilles was dissolved in 2010, but our network
              partner still lists it as one area.{" "}
              {antillesNetworks
                ? `${antillesNetworks}, and their`
                : "These plans'"}{" "}
              coverage details may say Netherlands Antilles instead of {name}.
              Coverage isn&apos;t listed island by island, so which network you
              get can vary by island.
              {upper === "SX" && (
                <>
                  {" "}
                  St. Maarten is the Dutch side of the island. For the French
                  side, see{" "}
                  <Link
                    href="/country/mf"
                    className="text-brand underline underline-offset-2"
                  >
                    St. Martin
                  </Link>
                  .
                </>
              )}
            </p>
          </div>
        )}
        {via && (
          <div className="mt-3 mb-5 rounded-2xl border border-line bg-card p-4 text-sm leading-relaxed">
            <p className="font-medium">
              <span className="flag mr-1.5" aria-hidden>
                {flagEmoji(via.code)}
              </span>
              {name} uses{" "}
              <Link
                href={`/country/${via.code.toLowerCase()}`}
                className="text-brand underline underline-offset-2"
              >
                {via.name}
              </Link>
              &apos;s mobile networks
            </p>
            <p className="mt-1 text-muted">{via.note}</p>
          </div>
        )}
        <p className="mt-1 mb-5 text-muted">
          {via
            ? `${via.name} plans that work in ${name}. Your eSIM and receipt will show ${via.name}.`
            : local.length > 0
              ? regional.length > 0
                ? `${name}-only plans, plus regional and global plans that also work in ${name}.`
                : `eSIM plans for ${name}.`
              : `There's no ${name}-only plan yet, but these regional and global plans work there.`}
          {alsoServes.length > 0 && (
            <>
              {" "}
              {name} plans also work in{" "}
              {alsoServes.map((s, i) => (
                <span key={s.code}>
                  {i > 0 && (i === alsoServes.length - 1 ? " and " : ", ")}
                  <Link
                    href={`/country/${s.code.toLowerCase()}`}
                    className="text-brand underline underline-offset-2"
                  >
                    {s.name}
                  </Link>
                </span>
              ))}
              .
            </>
          )}
        </p>
        {local.some((p) => p.ipRoute) && (
          <div className="mb-6">
            <IpRouteNote countryCode={code.toUpperCase()} countryName={name} />
          </div>
        )}
        {/* One list: the country's own plans first at equal prices, then regional and global ones. */}
        <PlanGrid
          plans={[...local, ...regional]}
          // On a San Marino or Vatican City page the cards are Italy plans, so they
          // don't get the "<country> only" label.
          coverageFor={via ? undefined : { code: code.toUpperCase(), name }}
          initialLimit={local.length + regional.length > 15 ? 12 : undefined}
        />
      </section>

      {hasMap && (
        <section className="mt-12">
          <h2 className="mb-4 text-xl font-semibold tracking-tight">
            Map of {name}
          </h2>
          <CoverageMap
            src={`/country/${code.toLowerCase()}/coverage.svg`}
            covered={[{ code: upper, name }]}
            mode="zoom"
            alt={`Map of ${name} and its neighbors`}
            single
          />
        </section>
      )}
    </div>
  );
}
