import "server-only";
import { unstable_cache } from "next/cache";
import { listAllProducts, type RoamProduct } from "./roam";
import { slugify, type IpRoute } from "./format";
import { tidyPlaceName } from "@/lib/place-name";

/** A plan as shown to shoppers. Contains no wholesale pricing. */
export type Plan = {
  code: string;
  name: string;
  /** Country name, or region name such as "Europe (40+ areas)". */
  coverageName: string;
  kind: "country" | "region";
  /** Country code for single-country plans, region slug for regional plans. */
  coverageKey: string;
  priceCents: number;
  compareAtCents: number | null;
  currency: string;
  dataMb: number;
  days: number;
  daily: boolean;
  speed: string;
  countries: { code: string; name: string; operators: string[] }[];
  voice: {
    inboundMinutes: number;
    outboundMinutes: number;
    smsCount: number;
  } | null;
  /**
   * Set only in countries where ROAM sells both versions of a plan: "hk" for the
   * standard plan (routed through Hong Kong), "local" for the "(nonhkip)" one.
   */
  ipRoute?: IpRoute;
};

export type Destination = {
  code: string;
  name: string;
  planCount: number;
  fromCents: number;
  /** True when the country is only covered by regional plans. */
  regionalOnly?: boolean;
};

export type Region = {
  slug: string;
  name: string;
  countryCount: number;
  planCount: number;
  fromCents: number;
};

export type Catalog = {
  plans: Plan[];
  destinations: Destination[];
  regions: Region[];
  /** Wholesale cents by plan code. Server-only; never pass to client components. */
  wholesale: Record<string, number>;
};

// "Europe (40+ areas) 3GB 30Days" -> "Europe (40+ areas)"
// "Global (160+ areas) 2GB 365Days (with Voice & SMS)" -> "Global (160+ areas)"
// "North America 1.5GB/Day" -> "North America"
const SUFFIX = /\s+[\d.]+\s*(MB|GB)(\/Day)?(\s+\d+\s*Days?)?(\s.*)?$/i;

export function regionNameFromProduct(name: string): string {
  return (
    name
      .replace(SUFFIX, "")
      .replace(/(\S)\(/g, "$1 (")
      .trim() || name
  );
}

/** Our own names for places ROAM names differently, by country code. */
const COUNTRY_NAMES: Record<string, string> = {
  CN: "China",
  TW: "Taiwan",
  HK: "Hong Kong",
  MO: "Macao",
  VG: "British Virgin Islands",
  RE: "Réunion",
  AX: "Åland Islands",
  CD: "Congo, D.R.",
  CG: "Congo, Rep.",
  BL: "St. Barthélemy",
};
/** Our own names for ROAM regions, by ROAM's name. */
const REGION_NAMES: Record<string, string> = {
  "China (mainland HK Macao)": "China (Mainland, HK & Macao)",
  "China mainland & Japan & South Korea": "China, Japan & South Korea",
  "Singapore & Malaysia & Thailand": "Singapore, Malaysia & Thailand",
  // Asia plans share one pattern. The counts match each region's country list.
  "Asia (7 areas)": "Asia (7 Countries)",
  "Asia (12 areas)": "Asia (12 Countries)",
  "Asia-20": "Asia (20 Countries)",
  // Worldwide plans, smallest to largest. Each still starts with "Global",
  // which isGlobalRegion relies on.
  "Global (120+ areas)": "Global",
  Global139: "Global Plus",
  "Global (160+ areas)": "Global Max",
};

/**
 * ROAM regions we don't sell, by ROAM's name. Their plans are left out of the
 * catalog, so they have no pages, don't appear in search and can't be bought.
 * Global Max ("Global (160+ areas)") is held back until ROAM explains where its
 * phone number for calls and SMS comes from.
 */
const HIDDEN_REGIONS = new Set(["Global (160+ areas)"]);

const countryName = (code: string, roamName: string) =>
  tidyPlaceName(COUNTRY_NAMES[code] ?? roamName);

/**
 * ROAM still lists "Netherlands Antilles" (AN), which was dissolved in 2010.
 * Its coverage is shown under the islands travellers look for, each with its
 * own page. Bonaire, Saba and St. Eustatius share the code BQ, so they use
 * their ISO 3166-2 subdivision codes.
 */
const SPLIT_LOCATIONS: Record<string, { code: string; name: string }[]> = {
  AN: [
    { code: "BQ-BO", name: "Bonaire" },
    { code: "CW", name: "Curaçao" },
    { code: "BQ-SA", name: "Saba" },
    { code: "BQ-SE", name: "St. Eustatius" },
    { code: "SX", name: "St. Maarten" },
  ],
};

/**
 * Places ROAM doesn't list that use a neighbor's mobile networks. Each gets its
 * own page showing the neighbor's country plans, which are not changed: their
 * codes, coverage and network lists stay as ROAM sends them.
 */
export const SERVED_BY: Record<
  string,
  { name: string; via: string; note: string }
> = {
  SM: {
    name: "San Marino",
    via: "IT",
    note: "San Marino is surrounded by Italy and is covered by Italian mobile networks, so Italy plans work there. San Marino also has its own network, which these plans don't include. If your phone switches to it, data won't work: set your network manually to an Italian one listed above.",
  },
  VA: {
    name: "Vatican City",
    via: "IT",
    note: "Vatican City is inside Rome and is covered by Italian mobile networks, so Italy plans work there.",
  },
};

/** The islands of the former Netherlands Antilles, which ROAM still lists as one area. */
export const FORMER_ANTILLES = SPLIT_LOCATIONS.AN;

/**
 * "Regional plans use Chippie and global plans use Digicel or Chippie (4G)",
 * built from the networks the given plans list for one place.
 */
export function networksByPlanGroup(plans: Plan[], code: string): string {
  const groups: [string, Plan[]][] = [
    [
      "regional",
      plans.filter(
        (p) => p.kind === "region" && !isGlobalRegion({ name: p.coverageName }),
      ),
    ],
    [
      "global",
      plans.filter(
        (p) => p.kind === "region" && isGlobalRegion({ name: p.coverageName }),
      ),
    ],
  ];
  const types = new Set<string>();
  const parts = groups.flatMap(([label, list]) => {
    const names = [
      ...new Set(
        list.flatMap((p) =>
          (p.countries.find((c) => c.code === code)?.operators ?? []).map(
            (o) => {
              const m = o.match(/^(.*?)\s*\((.*)\)$/);
              if (m) types.add(m[2]);
              return m ? m[1] : o;
            },
          ),
        ),
      ),
    ].sort((a, b) =>
      a === "Digicel" ? -1 : b === "Digicel" ? 1 : a.localeCompare(b),
    );
    return names.length ? [`${label} plans use ${names.join(" or ")}`] : [];
  });
  if (!parts.length) return "";
  const text = parts.join(" and ");
  return `${text[0].toUpperCase()}${text.slice(1)}${types.size === 1 ? ` (${[...types][0]})` : ""}`;
}

function toPlan(p: RoamProduct): Plan {
  const isRegion = p.locationNetworkList.length > 1;
  const sell = p.promotionalPriceCents ?? p.retailPriceCents;
  const roamRegionName = regionNameFromProduct(p.name);
  const first = p.locationNetworkList[0];
  const coverageName = isRegion
    ? (REGION_NAMES[roamRegionName] ?? roamRegionName)
    : first
      ? countryName(first.locationCode, first.locationName)
      : p.region;
  return {
    code: p.code,
    name: p.name,
    coverageName,
    kind: isRegion ? "region" : "country",
    // The URL slug comes from ROAM's name, so renaming a region keeps its address.
    coverageKey: isRegion ? slugify(roamRegionName) : p.region,
    priceCents: sell,
    compareAtCents: p.promotionalPriceCents != null ? p.retailPriceCents : null,
    currency: p.currency,
    dataMb: Math.round(p.dataBytes / 2 ** 20),
    days: p.duration.amount,
    daily: p.isDailyPlan,
    speed: p.speed,
    countries: p.locationNetworkList
      .flatMap((l) => {
        const operators = [
          ...new Set(
            l.operatorList.map((o) => `${o.operatorName} (${o.networkType})`),
          ),
        ];
        const split = SPLIT_LOCATIONS[l.locationCode];
        if (split) return split.map((s) => ({ ...s, operators }));
        return [
          {
            code: l.locationCode,
            name: countryName(l.locationCode, l.locationName),
            operators,
          },
        ];
      })
      .filter((c, i, all) => all.findIndex((o) => o.code === c.code) === i)
      .sort((a, b) => a.name.localeCompare(b.name)),
    voice: p.voiceSmsAllowance,
  };
}

/** Full catalog, cached for an hour so pages don't hit the API on every request. */
export const getCatalog = unstable_cache(loadCatalog, ["catalog-v16"], {
  revalidate: 3600,
  tags: ["catalog"],
});

// Catalog loading state shared by everything in this server process. Pages and
// API routes are bundled separately, so a plain module variable would give each
// its own copy; globalThis gives them one.
type CatalogState = {
  inflight: Promise<Catalog> | null;
  lastGood: Catalog | null;
  failedAt: number;
  lastError: unknown;
};
const state: CatalogState = ((
  globalThis as { __atcCatalog?: CatalogState }
).__atcCatalog ??= {
  inflight: null,
  lastGood: null,
  failedAt: 0,
  lastError: null,
});

/** After a failed rebuild with nothing to fall back on, fail fast for this long instead of retrying on every request. */
const FAILURE_COOLDOWN_MS = 30_000;

/**
 * One rebuild at a time, falling back to the last good catalog when ROAM
 * fails, so an outage doesn't send every visitor into its own slow rebuild.
 */
function loadCatalog(): Promise<Catalog> {
  if (
    !state.lastGood &&
    state.failedAt &&
    Date.now() - state.failedAt < FAILURE_COOLDOWN_MS
  ) {
    return Promise.reject(state.lastError ?? new Error("Catalog unavailable"));
  }
  state.inflight ??= buildCatalog()
    .then((catalog) => {
      state.lastGood = catalog;
      state.failedAt = 0;
      return catalog;
    })
    .catch((err) => {
      if (state.lastGood) {
        console.error(
          "[catalog] rebuild failed; serving the last good catalog",
          err,
        );
        return state.lastGood;
      }
      state.failedAt = Date.now();
      state.lastError = err;
      throw err;
    })
    .finally(() => {
      state.inflight = null;
    });
  return state.inflight;
}

async function buildCatalog(): Promise<Catalog> {
  const products = await listAllProducts();
  const plans = products
    .filter((p) => p.currency === "USD" && p.retailPriceCents > 0)
    .filter((p) => !HIDDEN_REGIONS.has(regionNameFromProduct(p.name)))
    .map(toPlan)
    .sort((a, b) => a.priceCents - b.priceCents);

  // Label Hong Kong and local IP plans, but only in countries that offer both,
  // so shoppers can tell look-alike plans apart.
  const isLocalIp = (p: Plan) => /\(nonhkip\)/i.test(p.name);
  const withLocalIp = new Set(
    plans
      .filter((p) => p.kind === "country" && isLocalIp(p))
      .map((p) => p.coverageKey),
  );
  for (const p of plans) {
    if (p.kind === "country" && withLocalIp.has(p.coverageKey))
      p.ipRoute = isLocalIp(p) ? "local" : "hk";
  }

  const wholesale: Record<string, number> = {};
  for (const p of products) wholesale[p.code] = p.price;

  const dest = new Map<string, Destination>();
  const reg = new Map<string, Region>();
  for (const plan of plans) {
    if (plan.kind === "country") {
      const c = plan.countries[0];
      const d = dest.get(c.code) ?? {
        code: c.code,
        name: c.name,
        planCount: 0,
        fromCents: Infinity,
      };
      d.planCount++;
      d.fromCents = Math.min(d.fromCents, plan.priceCents);
      dest.set(c.code, d);
    } else {
      const r = reg.get(plan.coverageKey) ?? {
        slug: plan.coverageKey,
        name: plan.coverageName,
        countryCount: 0,
        planCount: 0,
        fromCents: Infinity,
      };
      r.planCount++;
      r.countryCount = Math.max(r.countryCount, plan.countries.length);
      r.fromCents = Math.min(r.fromCents, plan.priceCents);
      reg.set(plan.coverageKey, r);
    }
  }

  // San Marino and Vatican City show the Italy plans.
  for (const [code, s] of Object.entries(SERVED_BY)) {
    const host = dest.get(s.via);
    if (host && !host.regionalOnly && !dest.has(code))
      dest.set(code, {
        code,
        name: s.name,
        planCount: host.planCount,
        fromCents: host.fromCents,
      });
  }

  // Countries with no plan of their own are still reachable through regional plans.
  for (const plan of plans) {
    if (plan.kind !== "region") continue;
    for (const c of plan.countries) {
      const existing = dest.get(c.code);
      if (existing && !existing.regionalOnly) continue;
      const d = existing ?? {
        code: c.code,
        name: c.name,
        planCount: 0,
        fromCents: Infinity,
        regionalOnly: true,
      };
      d.planCount++;
      d.fromCents = Math.min(d.fromCents, plan.priceCents);
      dest.set(c.code, d);
    }
  }

  return {
    plans,
    destinations: [...dest.values()].sort((a, b) =>
      a.name.localeCompare(b.name),
    ),
    regions: [...reg.values()].sort(
      (a, b) => a.countryCount - b.countryCount || a.name.localeCompare(b.name),
    ),
    wholesale,
  };
}

/** Worldwide plans ("Global (120+ areas)", "Global139", ...) as opposed to one region. */
export function isGlobalRegion(r: { name: string }): boolean {
  return /^global/i.test(r.name.trim());
}

export async function getPlan(code: string): Promise<Plan | undefined> {
  const { plans } = await getCatalog();
  return plans.find((p) => p.code === code);
}

/**
 * Plans for one country: its own plans plus regional plans that cover it. For a
 * place in SERVED_BY, its neighbor's country plans (`via` names the neighbor).
 * `alsoServes` lists the places that use this country's plans.
 */
export async function getCountryPlans(countryCode: string) {
  const { plans, destinations } = await getCatalog();
  const code = countryCode.toUpperCase();
  const destination = destinations.find((d) => d.code === code);
  const served = SERVED_BY[code];
  const hostName =
    served && destinations.find((d) => d.code === served.via)?.name;
  const via =
    served && hostName
      ? { code: served.via, name: hostName, note: served.note }
      : undefined;
  const local = plans.filter(
    (p) => p.kind === "country" && p.coverageKey === (via?.code ?? code),
  );
  const regional = via
    ? []
    : plans.filter(
        (p) => p.kind === "region" && p.countries.some((c) => c.code === code),
      );
  const name =
    destination?.name ??
    regional[0]?.countries.find((c) => c.code === code)?.name;
  const alsoServes = Object.entries(SERVED_BY)
    .filter(
      ([c, s]) => s.via === code && destinations.some((d) => d.code === c),
    )
    .map(([c, s]) => ({ code: c, name: s.name }));
  return { code, name, local, regional, via, alsoServes };
}

export async function getRegionPlans(slug: string) {
  const { plans, regions } = await getCatalog();
  const region = regions.find((r) => r.slug === slug);
  return {
    region,
    plans: plans.filter((p) => p.kind === "region" && p.coverageKey === slug),
  };
}

/** Popular travel destinations, shown first on the home page when present in the catalog. */
export const POPULAR = [
  "US",
  "JP",
  "GB",
  "FR",
  "IT",
  "ES",
  "TH",
  "MX",
  "TR",
  "KR",
  "DE",
  "AU",
];
