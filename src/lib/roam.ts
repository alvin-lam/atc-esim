import "server-only";

/**
 * Minimal server-side client for the ROAM eSIM partner API.
 *
 * The API key never reaches the browser. The API also sends duplicate
 * CORS headers, which browsers reject, so every call must go through here.
 */

const BASE_URL = (process.env.ROAM_API_BASE_URL || "https://partner.weroam.xyz/api").replace(/\/$/, "");

export class RoamError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = "RoamError";
  }

  /**
   * True when retrying the same request later could succeed. When in doubt this
   * says "transient": a stuck order can be retried or refunded by hand, but an
   * automatic refund for a problem on our side (or ROAM's) cannot be undone.
   */
  get transient(): boolean {
    const s = this.status;
    // ROAM 409: "idempotency key conflict" (2102) and "order exists but can't be
    // replayed" (2103) will never succeed on retry. Other 409s may.
    if (s === 409) return !(this.code && PERMANENT_CONFLICT_CODES.has(this.code));
    // 401/403 mean our API key is wrong or was rotated: fix the key, then retry.
    // The customer did nothing wrong, so this must not trigger a refund.
    if (s === 401 || s === 403) return true;
    // A failure reported inside a 200 response is permanent only for known
    // business errors; anything else (e.g. "temporary upstream issue") is retried.
    if (this.inBody) return !(this.code && PERMANENT_BODY_CODES.has(this.code));
    return s === 0 || s === 408 || s === 429 || s >= 500;
  }

  /** Set when ROAM answered HTTP 200 with `success: false`. */
  inBody = false;
}

/** ROAM 409 codes that will never succeed on retry. */
const PERMANENT_CONFLICT_CODES = new Set(["2102", "2103"]);
/**
 * ROAM business errors (insufficient balance, price changed, product not
 * found or unavailable, invalid request) that retrying cannot fix.
 */
const PERMANENT_BODY_CODES = new Set(["3001", "4000", "4001", "4100"]);

export class RoamOrderFailedError extends Error {
  constructor(readonly status: string) {
    super(`ROAM order ended with status "${status}"`);
    this.name = "RoamOrderFailedError";
  }
}

type Init = { method?: "GET" | "POST"; body?: unknown; timeoutMs?: number };

export async function roamFetch<T>(path: string, { method = "GET", body, timeoutMs = 20_000 }: Init = {}): Promise<T> {
  const key = process.env.ROAM_API_KEY;
  if (!key) throw new RoamError("ROAM_API_KEY is not set", 0);

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        "X-API-Key": key,
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch (err) {
    throw new RoamError(`ROAM request failed: ${(err as Error).message}`, 0);
  }

  const text = await res.text();
  let json: unknown = undefined;
  try {
    json = text ? JSON.parse(text) : undefined;
  } catch {
    /* non-JSON body */
  }

  // Two error formats exist: {success:false,error:{code,message}} and RFC 7807 problem+json.
  const j = json as Loose | undefined;
  const failed = !res.ok || j?.success === false;
  if (failed) {
    const message = j?.error?.message || j?.detail || j?.title || `HTTP ${res.status}`;
    const code = j?.error?.code ?? j?.type;
    const err = new RoamError(message, res.ok ? 400 : res.status, code != null ? String(code) : undefined, json);
    err.inBody = res.ok;
    throw err;
  }
  return json as T;
}

// ---------- Types (fields we rely on) ----------

/**
 * Order and eSIM responses are not fully documented, so callers probe a few
 * possible field names. This alias keeps that looseness in one place.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Loose = Record<string, any>;

export type RoamProduct = {
  code: string;
  name: string;
  /** Wholesale price in cents. Never send to the browser. */
  price: number;
  retailPriceCents: number;
  promotionalPriceCents: number | null;
  currency: string;
  dataBytes: number;
  duration: { amount: number; unit: string };
  region: string;
  speed: string;
  networkType: string;
  activationMethod: string;
  locationNetworkList: {
    locationCode: string;
    locationName: string;
    operatorList: { networkType: string; operatorName: string }[];
  }[];
  planType: string;
  isDailyPlan: boolean;
  voiceSmsAllowance: { inboundMinutes: number; outboundMinutes: number; smsCount: number } | null;
};

type ProductPage = {
  success: true;
  data: { products: RoamProduct[]; pagination: { total: number; page: number; perPage: number; totalPages: number } };
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Retries a read-only call on temporary failures: timeouts, network errors,
 * server errors and rate limits (max 8 requests/second per key). ROAM can be
 * slow at times, and the build loads the catalog, so one slow request
 * shouldn't fail a deploy. Never used for order creation.
 */
async function withRetry<T>(fn: () => Promise<T>, attempts = 4): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (err) {
      if (!(err instanceof RoamError) || !err.transient || i >= attempts) throw err;
      console.warn(`[roam] attempt ${i} failed (${err.message}), retrying`);
      await sleep(1000 * i + Math.random() * 500);
    }
  }
}

export async function listAllProducts(): Promise<RoamProduct[]> {
  const perPage = 100; // API maximum
  const products: RoamProduct[] = [];
  // Sequential on purpose: parallel pages can trip the API's per-second rate limit.
  for (let page = 1, totalPages = 1; page <= totalPages; page++) {
    const res = await withRetry(() =>
      roamFetch<ProductPage>("/v1/products/list", { method: "POST", body: { page, perPage } }),
    );
    totalPages = res.data.pagination.totalPages;
    products.push(...res.data.products);
  }
  return products;
}

export async function getBalanceCents(): Promise<number> {
  const res = await roamFetch<{ data: { balance: { available: number } } }>("/v1/account/balance");
  return res.data.balance.available;
}

export type OrderLine = { productCode: string; quantity: number; expectedPrice: number };

export async function createOrder(idempotencyKey: string, products: OrderLine[]) {
  return roamFetch<Loose>("/v1/orders/create", {
    method: "POST",
    body: { idempotencyKey, products },
    timeoutMs: 45_000, // leaves room for Stripe calls within the 60 s route limit
  });
}

export async function getOrder(orderId: string) {
  return roamFetch<Loose>(`/v1/orders/${encodeURIComponent(orderId)}`);
}

export async function getEsim(identifier: string) {
  return roamFetch<Loose>(`/v1/esims/${encodeURIComponent(identifier)}`);
}

export async function listEsims(page: number, pageSize = 100) {
  return roamFetch<Loose>("/v1/esims/list", {
    method: "POST",
    body: { page, pageSize, sortBy: "date", sortOrder: "desc" },
  });
}
