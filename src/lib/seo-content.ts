import "server-only";
import type { Plan } from "./catalog";
import { getCountryPlans, getPlan, getRegionPlans } from "./catalog";
import { STORE_NAME } from "./config";
import { formatData, formatDays, formatPrice, IP_ROUTE_LABEL } from "./format";
import { breadcrumbs, SITE_URL } from "./seo";

/**
 * Titles, descriptions and structured data for catalog pages, built from the
 * live catalog so every page gets unique, accurate text. Both generateMetadata
 * and the page render use these, so they can't drift apart.
 */

export type PageSeo = {
  title: string;
  description: string;
  path: string;
  jsonLd: unknown[];
};

const BRAND = { "@type": "Brand", name: STORE_NAME };
const IN_STOCK = "https://schema.org/InStock";
// No MerchantReturnPolicy: schema.org's categories are built around shipped
// returns and time windows. "Not permitted" would be wrong now that refunds are
// allowed before install (minus a 20% restocking fee), and no window fits a rule
// that ends at install. The policy is on /faq#refunds and /terms#refunds.

const dollars = (cents: number) => (cents / 100).toFixed(2);

/** "1 data plan", "8 data plans". */
const plans_ = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

/** First title that fits in a search result (about 60 characters), else the shortest. */
function fitTitle(...candidates: string[]): string {
  return (
    candidates.find((t) => t.length <= 60) ?? candidates[candidates.length - 1]
  );
}

/** Network names in these plans, for one country when a code is given (regional plans list many). */
function carriers(plans: Plan[], max = 3, code?: string): string[] {
  const names = plans.flatMap((p) =>
    p.countries
      .filter((c) => !code || c.code === code)
      .flatMap((c) => c.operators.map((o) => o.replace(/\s*\(.*\)$/, ""))),
  );
  return [...new Set(names)].slice(0, max);
}

function aggregateProduct(
  name: string,
  description: string,
  path: string,
  plans: Plan[],
) {
  const prices = plans.map((p) => p.priceCents);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    description,
    image: `${SITE_URL}/opengraph-image`,
    brand: BRAND,
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "USD",
      lowPrice: dollars(Math.min(...prices)),
      highPrice: dollars(Math.max(...prices)),
      offerCount: plans.length,
      availability: IN_STOCK,
      url: `${SITE_URL}${path}`,
    },
  };
}

export async function countrySeo(code: string): Promise<PageSeo | null> {
  const { name, local, regional, via } = await getCountryPlans(code);
  // The page lists the country's own plans and the regional and global plans that work there.
  const plans = [...local, ...regional];
  if (!name || plans.length === 0) return null;

  const path = `/country/${code.toLowerCase()}`;
  const from = formatPrice(Math.min(...plans.map((p) => p.priceCents)));
  const upper = code.toUpperCase();
  const global = regional.filter((p) =>
    /^global/i.test(p.coverageName.trim()),
  ).length;
  const others =
    regional.length === 0
      ? ""
      : global === 0
        ? plans_(regional.length, "regional plan")
        : global === regional.length
          ? plans_(global, "global plan")
          : `${regional.length} regional and global plans`;
  const ip = local.some((p) => p.ipRoute)
    ? ", with Hong Kong IP or local IP"
    : "";
  const describe = (maxOps: number, tail: string) => {
    const ops = maxOps
      ? carriers(local.length ? local : regional, maxOps, via?.code ?? upper)
      : [];
    const on = ops.length ? ` on ${ops.join(", ")}` : "";
    // San Marino and Vatican City are sold Italy plans, and the text says so.
    if (via)
      return `Travel eSIM for ${name} from ${from}: ${plans_(local.length, `${via.name} plan`)} that work in ${name}${on}.${tail}`;
    return local.length
      ? `Buy a ${name} travel eSIM from ${from}. ${plans_(local.length, `${name} plan`)}${on}${ip}${
          others ? `, plus ${others}` : ""
        }.${tail}`
      : `Travel eSIM for ${name} from ${from}: ${others} that work in ${name}${on}.${tail}`;
  };
  // Search results show about 160 characters, so use the fullest version that fits.
  const candidates = [
    describe(3, " Instant QR code delivery, no roaming fees."),
    describe(2, " Instant QR code delivery, no roaming fees."),
    describe(2, " Instant QR code delivery."),
    describe(1, " Instant QR code delivery."),
    describe(1, ""),
    describe(0, ""),
  ];
  const description =
    candidates.find((d) => d.length <= 160) ??
    candidates[candidates.length - 1];

  return {
    title: fitTitle(
      `${name} eSIM: data plans from ${from}`,
      `${name} eSIM from ${from}`,
      `${name} eSIM`,
    ),
    description,
    path,
    jsonLd: [
      breadcrumbs([
        { name: "Destinations", path: "/destinations" },
        { name, path },
      ]),
      aggregateProduct(`${name} eSIM`, description, path, plans),
    ],
  };
}

export async function regionSeo(slug: string): Promise<PageSeo | null> {
  const { region, plans } = await getRegionPlans(slug);
  if (!region || plans.length === 0) return null;

  const path = `/region/${slug}`;
  const from = formatPrice(region.fromCents);
  const description = `One ${region.name} eSIM for ${region.countryCount} countries, from ${from}. ${plans_(plans.length, "data plan")} with instant QR code delivery and no roaming fees.`;

  return {
    title: fitTitle(
      `${region.name} eSIM: ${region.countryCount} countries from ${from}`,
      `${region.name} eSIM from ${from}`,
      `${region.name} eSIM`,
    ),
    description,
    path,
    jsonLd: [
      breadcrumbs([
        { name: "Home", path: "/" },
        { name: region.name, path },
      ]),
      aggregateProduct(`${region.name} eSIM`, description, path, plans),
    ],
  };
}

export async function planSeo(code: string): Promise<PageSeo | null> {
  const plan = await getPlan(code);
  if (!plan) return null;

  const path = `/plan/${plan.code}`;
  const data = formatData(plan.dataMb, plan.daily);
  const days = formatDays(plan.days);
  const price = formatPrice(plan.priceCents, plan.currency);
  const where =
    plan.kind === "country"
      ? plan.coverageName
      : `${plan.coverageName} (${plan.countries.length} countries)`;
  // Hong Kong IP and Local IP versions of a plan are otherwise identical, so the
  // label keeps their titles and descriptions distinct.
  const ip = plan.ipRoute ? IP_ROUTE_LABEL[plan.ipRoute] : "";
  const description = `${where} eSIM with ${data} of ${plan.speed} data for ${days}${ip ? `, ${ip}` : ""}, ${price}.${
    plan.voice ? " Includes calls and SMS." : ""
  } Instant QR code delivery, no roaming fees.`;
  const parent =
    plan.kind === "country"
      ? {
          name: plan.coverageName,
          path: `/country/${plan.coverageKey.toLowerCase()}`,
        }
      : { name: plan.coverageName, path: `/region/${plan.coverageKey}` };

  return {
    title: ip
      ? fitTitle(
          `${plan.coverageName} eSIM ${data}, ${days}, ${ip}: ${price}`,
          `${plan.coverageName} ${data}, ${days}, ${ip}: ${price}`,
          `${plan.coverageName} ${data}, ${days}, ${ip}`,
        )
      : fitTitle(
          `${plan.coverageName} eSIM ${data}, ${days}: ${price}`,
          `${plan.coverageName} ${data}, ${days}: ${price}`,
          `${plan.coverageName} ${data}, ${days}`,
        ),
    description,
    path,
    jsonLd: [
      breadcrumbs([
        { name: "Destinations", path: "/destinations" },
        parent,
        { name: `${data}, ${days}`, path },
      ]),
      {
        "@context": "https://schema.org",
        "@type": "Product",
        name: `${plan.coverageName} eSIM ${data} ${days}${ip ? ` (${ip})` : ""}`,
        sku: plan.code,
        description,
        image: `${SITE_URL}/opengraph-image`,
        brand: BRAND,
        offers: {
          "@type": "Offer",
          price: dollars(plan.priceCents),
          priceCurrency: plan.currency,
          availability: IN_STOCK,
          url: `${SITE_URL}${path}`,
          seller: { "@type": "Organization", name: STORE_NAME },
        },
      },
    ],
  };
}
