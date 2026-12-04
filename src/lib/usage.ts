import "server-only";
import { getPlan } from "./catalog";
import { roamFetch, type Loose } from "./roam";

/** Data usage for one eSIM, as shown on the order page. */
export type EsimUsage = {
  iccid: string;
  status: "not_active" | "active" | "used_up" | "expired" | "canceled";
  usedBytes: number;
  totalBytes: number;
  /** Daily plans: the allowance resets each day, so the numbers are today's. */
  daily: boolean;
  daysLeft?: number;
  /** When the plan ends. Left out before activation, when ROAM's date is the install deadline instead. */
  expiresAt?: string;
  /** When ROAM last updated the numbers. */
  updatedAt?: string;
};

const num = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? v : 0;

/**
 * Usage comes from ROAM's eSIM list, searched by ICCID: the single eSIM view
 * doesn't include data used. Returns undefined when ROAM has no such eSIM.
 */
export async function getUsage(iccid: string): Promise<EsimUsage | undefined> {
  const res = await roamFetch<Loose>("/v1/esims/list", {
    method: "POST",
    body: { page: 1, pageSize: 5, search: iccid },
  });
  const e: Loose | undefined = (res?.data?.esims ?? []).find(
    (x: Loose) => x?.iccid === iccid,
  );
  if (!e) return undefined;

  const raw = typeof e.status === "string" ? e.status.toLowerCase() : "";
  const activated = Boolean(e.activatedAt) || num(e.dataUsedBytes) > 0;
  const ended =
    typeof e.expiresAt === "string" && Date.parse(e.expiresAt) < Date.now();
  const status: EsimUsage["status"] =
    raw === "canceled" || raw === "cancelled"
      ? "canceled"
      : raw === "used-up"
        ? "used_up"
        : activated && (ended || raw === "expired")
          ? "expired"
          : activated || raw === "in-use"
            ? "active"
            : "not_active";

  const plan =
    typeof e.productCode === "string"
      ? await getPlan(e.productCode).catch(() => undefined)
      : undefined;
  return {
    iccid,
    status,
    usedBytes: num(e.dataUsedBytes),
    totalBytes: num(e.dataTotalBytes),
    daily: plan?.daily ?? false,
    daysLeft:
      status === "active" && typeof e.daysUntilExpiry === "number"
        ? Math.max(0, e.daysUntilExpiry)
        : undefined,
    expiresAt:
      status !== "not_active" && typeof e.expiresAt === "string"
        ? e.expiresAt
        : undefined,
    updatedAt: typeof e.updatedAt === "string" ? e.updatedAt : undefined,
  };
}
