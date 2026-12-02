import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCountryPlans, POPULAR } from "@/lib/catalog";
import { flagEmoji } from "@/lib/format";
import { PlanGrid } from "@/components/plan-grid";
import { IpRouteNote } from "@/components/ip-route-note";
import { JsonLd } from "@/components/json-ld";
import { countrySeo } from "@/lib/seo-content";
import { pageMeta } from "@/lib/seo";

/** Rebuild this page from the catalog at most once an hour. */
export const revalidate = 3600;

export async function generateStaticParams() {
  return POPULAR.slice(0, 4).map((c) => ({ code: c.toLowerCase() }));
}

export async function generateMetadata({ params }: PageProps<"/country/[code]">): Promise<Metadata> {
  const { code } = await params;
  const seo = await countrySeo(code);
  return seo ? pageMeta(seo) : { title: "Not found", robots: { index: false } };
}

export default async function CountryPage({ params }: PageProps<"/country/[code]">) {
  const { code } = await params;
  const { name, local, regional } = await getCountryPlans(code);
  if (!name || (local.length === 0 && regional.length === 0)) notFound();

  const operators = [...new Set(local.flatMap((p) => p.countries[0]?.operators ?? []))];
  const seo = await countrySeo(code);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      {seo && <JsonLd data={seo.jsonLd} />}
      <nav className="text-sm text-muted">
        <Link href="/destinations" className="hover:text-ink">
          Destinations
        </Link>{" "}
        / {name}
      </nav>
      <header className="mt-4 flex items-center gap-4">
        <span className="flag text-5xl">{flagEmoji(code.toUpperCase())}</span>
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{name} eSIM</h1>
          {operators.length > 0 && <p className="mt-1 text-muted">Networks: {operators.slice(0, 4).join(", ")}</p>}
        </div>
      </header>

      {local.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-xl font-semibold tracking-tight">Plans for {name}</h2>
          {local.some((p) => p.ipRoute) && (
            <div className="mb-6">
              <IpRouteNote countryCode={code.toUpperCase()} countryName={name} />
            </div>
          )}
          <PlanGrid plans={local} />
        </section>
      )}

      {regional.length > 0 && (
        <section className="mt-14">
          <h2 className="text-xl font-semibold tracking-tight">
            {local.length > 0 ? "Travelling further?" : `Multi-country plans that cover ${name}`}
          </h2>
          <p className="mb-4 mt-1 text-muted">
            {local.length > 0
              ? `These multi-country plans also work in ${name}.`
              : `There's no ${name}-only plan yet, but these plans work there.`}
          </p>
          <PlanGrid plans={regional} showCoverage initialLimit={local.length > 0 ? 9 : undefined} />
        </section>
      )}
    </div>
  );
}
