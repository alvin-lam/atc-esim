/**
 * Where a plan's internet traffic exits. In some Asia-Pacific countries ROAM
 * sells each plan in two versions: one routed through Hong Kong, and one marked
 * "(nonhkip)" that uses a local IP address.
 */
export type IpRoute = "hk" | "local";
export const IP_ROUTE_LABEL: Record<IpRoute, string> = {
  hk: "Hong Kong IP",
  local: "Local IP",
};

/**
 * Places that ROAM covers as one area but the store lists separately, such as
 * the five islands of the former Netherlands Antilles. Each island has its own
 * page; lists and counts show the group once.
 */
export const AREA_GROUPS: Record<string, string> = {
  AN: "Bonaire, Curaçao, Saba, Sint Eustatius & Sint Maarten",
};

/** Number of areas a plan covers, counting a group of islands once. */
export function countAreas(
  countries: { code: string; group?: string }[],
): number {
  return new Set(countries.map((c) => c.group ?? c.code)).size;
}

export function formatPrice(cents: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    // Always two decimals ("$2.00", "$2.10") so prices line up and read the same everywhere.
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function formatData(mb: number, daily = false): string {
  const label =
    mb >= 1024 ? `${+(mb / 1024).toFixed(1)} GB` : `${Math.round(mb)} MB`;
  return daily ? `${label}/day` : label;
}

export function formatDays(days: number): string {
  return days === 1 ? "1 day" : `${days} days`;
}

/** Emoji flag from an ISO 3166-1 alpha-2 code. */
export function flagEmoji(code: string): string {
  // Subdivision codes such as "BQ-BO" (Bonaire) use their country's flag.
  const cc = code.toUpperCase().slice(0, 2);
  if (!/^[A-Z]{2}$/.test(cc) || (code.length > 2 && code[2] !== "-"))
    return "🌐";
  return String.fromCodePoint(
    ...[...cc].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65),
  );
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
