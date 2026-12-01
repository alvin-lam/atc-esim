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

  /** True when retrying the same request later could succeed. */
  get transient(): boolean {
    return this.status === 0 || this.status === 408 || this.status === 409 || this.status === 429 || this.status >= 500;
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
    // A body-level failure on a 200 is treated as a client error.
    throw new RoamError(message, res.ok ? 400 : res.status, code != null ? String(code) : undefined, json);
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
