import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCatalog, getRegionPlans, isGlobalRegion } from "@/lib/catalog";
import { CoverageMap } from "@/components/coverage-map";
import { flagEmoji, countAreas } from "@/lib/format";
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
  // Show grouped islands as one entry, where the first of them appears in the list.
  type Listed =
    | (typeof countries)[number]
    | { group: string; members: typeof countries };
  const listed: Listed[] = [];
  for (const c of countries) {
    if (!c.group) listed.push(c);
    else if (!listed.some((l) => "members" in l && l.group === c.group))
      listed.push({
        group: c.group,
        members: countries.filter((o) => o.group === c.group),
      });
  }
  const seo = await regionSeo(slug);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      {seo && <JsonLd data={seo.jsonLd} />}
      <nav className="text-sm text-muted">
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
        One eSIM that works in {countAreas(countries)} countries.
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
            slug={slug}
            covered={countries.map((c) => ({ code: c.code, name: c.name }))}
            mode={isGlobalRegion(region) ? "world" : "zoom"}
          />
        </div>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {listed.map((item) =>
            "members" in item ? (
              // A group of islands ROAM covers as one area: one entry, each island linked to its page.
              <li
                key={item.group}
                className="col-span-2 flex items-start gap-2 rounded-lg bg-card px-3 py-2 text-sm"
              >
                <span className="flag" aria-hidden>
                  🏝️
                </span>
                <span>
                  {item.members.map((c, i) => (
                    <span key={c.code}>
                      {i > 0 && (i === item.members.length - 1 ? " & " : ", ")}
                      <Link
                        href={`/country/${c.code.toLowerCase()}`}
                        className="hover:text-brand hover:underline"
                      >
                        {c.name}
                      </Link>
                    </span>
                  ))}
                </span>
              </li>
            ) : (
              <li
                key={item.code}
                className="flex items-center gap-2 rounded-lg bg-card px-3 py-2 text-sm"
              >
                <span className="flag">{flagEmoji(item.code)}</span>
                {item.name}
              </li>
            ),
          )}
        </ul>
      </section>
    </div>
  );
}
