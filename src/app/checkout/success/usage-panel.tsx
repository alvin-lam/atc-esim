"use client";

import type { EsimUsage } from "@/lib/usage";

const GB = 1024 ** 3;

function formatBytes(b: number): string {
  if (b >= GB) return `${(b / GB).toFixed(b >= 10 * GB ? 0 : 1)} GB`;
  return `${Math.round(b / 1024 ** 2)} MB`;
}

function ago(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (mins < 2) return "just now";
  if (mins < 60) return `${mins} minutes ago`;
  const h = Math.round(mins / 60);
  if (h < 48) return h === 1 ? "1 hour ago" : `${h} hours ago`;
  return `${Math.round(h / 24)} days ago`;
}

function day(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

const BADGE: Record<EsimUsage["status"], [string, string]> = {
  not_active: ["Not active yet", "bg-paper text-muted"],
  active: ["Active", "bg-brand-soft text-brand"],
  used_up: ["Data used up", "bg-amber-50 text-amber-900"],
  expired: ["Expired", "bg-paper text-muted"],
  canceled: ["Canceled", "bg-paper text-muted"],
};

/**
 * Data used and left for one eSIM, with days left and when the numbers were
 * last updated. ROAM's numbers run a few hours behind, which the panel says.
 */
export function UsagePanel({
  usage,
  refreshing,
  onRefresh,
}: {
  usage: EsimUsage;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const left = Math.max(0, usage.totalBytes - usage.usedBytes);
  const pct = usage.totalBytes
    ? Math.min(100, (usage.usedBytes / usage.totalBytes) * 100)
    : 0;
  const live = usage.status === "active";
  const low = live && pct >= 80;
  const bar = !live ? "bg-muted" : low ? "bg-amber-500" : "bg-brand";
  const [label, tone] = BADGE[usage.status];

  return (
    <div className="rounded-xl border border-line p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">
          {usage.daily ? "Today's data" : "Data usage"}
        </h3>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`}
        >
          {label}
        </span>
      </div>

      {usage.status === "not_active" ? (
        <p className="mt-2 text-sm text-muted">
          Your {formatBytes(usage.totalBytes)}
          {usage.daily ? " a day" : ""} and your plan&apos;s days start when the
          eSIM first connects at your destination. Check back here once
          you&apos;ve landed.
        </p>
      ) : usage.status === "canceled" ? (
        <p className="mt-2 text-sm text-muted">
          This eSIM was canceled and no longer works.
        </p>
      ) : (
        <>
          <p className="mt-3 flex items-baseline justify-between gap-3">
            {usage.status === "expired" ? (
              <span>
                <span className="text-2xl font-semibold tracking-tight">
                  {formatBytes(usage.usedBytes)}
                </span>{" "}
                <span className="text-sm text-muted">
                  used of {formatBytes(usage.totalBytes)}
                </span>
              </span>
            ) : (
              <span>
                <span className="text-2xl font-semibold tracking-tight">
                  {formatBytes(left)}
                </span>{" "}
                <span className="text-sm text-muted">
                  left of {formatBytes(usage.totalBytes)}
                </span>
              </span>
            )}
            {live && usage.daysLeft !== undefined && (
              <span className="shrink-0 text-right text-sm whitespace-nowrap">
                <span className="font-semibold">
                  {usage.daysLeft} {usage.daysLeft === 1 ? "day" : "days"}
                </span>{" "}
                <span className="text-muted">left</span>
              </span>
            )}
          </p>
          <div
            className="mt-2 h-2.5 overflow-hidden rounded-full bg-paper"
            role="progressbar"
            aria-label={usage.daily ? "Today's data used" : "Data used"}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pct)}
          >
            <div
              className={`h-full rounded-full ${bar}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="mt-1.5 flex justify-between gap-3 text-xs text-muted">
            <span>
              {usage.status === "expired"
                ? `${formatBytes(left)} unused`
                : `${formatBytes(usage.usedBytes)} used`}
            </span>
            {usage.expiresAt && (
              <span>
                {usage.status === "expired" ? "Ended" : "Ends"}{" "}
                {day(usage.expiresAt)}
              </span>
            )}
          </p>
          {low && (
            <p className="mt-3 text-sm text-amber-900">
              {usage.daily
                ? "You're close to today's limit. Your data refills tomorrow."
                : "You're running low. Buy a second plan before it runs out; it installs as a new eSIM."}
            </p>
          )}
          {usage.status === "used_up" && (
            <p className="mt-3 text-sm">
              {usage.daily
                ? "Today's data is used up. It refills tomorrow."
                : "This plan's data is used up. Keep the eSIM turned off, and buy a new plan if you need more data."}
            </p>
          )}
          {usage.status === "expired" && (
            <p className="mt-3 text-sm text-muted">
              This plan has ended. You can turn the eSIM off. Buy a new plan for
              your next trip.
            </p>
          )}
        </>
      )}

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3 text-xs text-muted">
        <p>
          {usage.updatedAt ? `Updated ${ago(usage.updatedAt)}. ` : ""}
          Usage can run a few hours behind.
        </p>
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="shrink-0 rounded-lg border border-line px-2.5 py-1.5 font-medium text-ink hover:border-ink/40 disabled:opacity-60"
        >
          {refreshing ? "Checking…" : "Refresh"}
        </button>
      </div>
    </div>
  );
}
