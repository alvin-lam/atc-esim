import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCatalog, getRegionPlans, isGlobalRegion } from "@/lib/catalog";
import { CoverageMap } from "@/components/coverage-map";
import { flagEmoji } from "@/lib/format";
import { PlanGrid } from "@/components/plan-grid";
import { JsonLd } from "@/components/json-ld";
import { regionSeo } from "@/lib/seo-content";
import { pageMeta } from "@/lib/seo";

/** Rebuild this page from the catalog at most once an hour. */
export const revalidate = 3600;

export async function generateStaticParams() {
  const { regions } = await getCatalog();
  return regions.slice(0, 2).map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/region/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const seo = await regionSeo(slug);
  return seo ? pageMeta(seo) : { title: "Not found", robots: { index: false } };
}

export default async function RegionPage({
  params,
}: PageProps<"/region/[slug]">) {
  const { slug } = await params;
  const { region, plans } = await getRegionPlans(slug);
  if (!region || plans.length === 0) notFound();

  // Plans under one name can differ slightly in coverage; list the widest.
  const countries = plans.reduce(
    (a, p) => (p.countries.length > a.length ? p.countries : a),
    plans[0].countries,
  );
  const seo = await regionSeo(slug);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      {seo && <JsonLd data={seo.jsonLd} />}
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link
          href={isGlobalRegion(region) ? "/#global" : "/#regions"}
          className="hover:text-ink"
        >
          {isGlobalRegion(region) ? "Global Plans" : "Regional Plans"}
        </Link>{" "}
        / {region.name}
      </nav>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
        {region.name} eSIM
      </h1>
      <p className="mt-1 text-muted">
        One eSIM that works in {countries.length} countries.
      </p>

      <section className="mt-10">
        <PlanGrid plans={plans} />
      </section>

      <section className="mt-14">
        <h2 className="mb-4 text-xl font-semibold tracking-tight">
          Countries covered
        </h2>
        <div className="mb-6">
          <CoverageMap
            src={`/region/${slug}/coverage.svg`}
            covered={countries.map((c) => ({ code: c.code, name: c.name }))}
            mode={isGlobalRegion(region) ? "world" : "zoom"}
          />
        </div>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {countries.map((c) => (
            <li
              key={c.code}
              className="flex items-center gap-2 rounded-lg bg-card px-3 py-2 text-sm"
            >
              <span className="flag">{flagEmoji(c.code)}</span>
              {c.name}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
