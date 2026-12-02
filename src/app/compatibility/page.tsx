import type { Metadata } from "next";
import Link from "next/link";
import { DeviceChecker } from "./device-checker";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Does my phone support eSIM? Compatibility check",
  description:
    "Check whether your iPhone, Pixel, Samsung or other phone supports eSIM and is unlocked before you buy a travel eSIM.",
  path: "/compatibility",
});

const checks = [
  {
    title: "Check on iPhone",
    steps: [
      "Open Settings > General > About.",
      'Scroll down. If you see "Digital SIM" or an EID number, your iPhone supports eSIM.',
      "Or go to Settings > Cellular (Mobile Data) and look for Add eSIM.",
    ],
  },
  {
    title: "Check on Android",
    steps: [
      "Open Settings > About phone > Status or SIM status.",
      "If you see an EID number, your phone supports eSIM.",
      'Or look for "Add eSIM" or "Download a SIM" under Settings > Network & internet > SIMs (Samsung: Connections > SIM manager).',
    ],
  },
];

export default function CompatibilityPage() {
  return (
    <>
      <div className="mx-auto max-w-3xl px-4 pt-12 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Does my phone support eSIM?
        </h1>
        <p className="mt-2 text-muted">
          Check before you buy. Your phone needs to support eSIM{" "}
          <strong className="text-ink">and</strong> be carrier-unlocked. No
          refunds once an eSIM is installed or activated.
        </p>

        <section className="mt-8">
          <h2 className="mb-3 text-lg font-semibold">Find your phone</h2>
          <DeviceChecker />
          <p className="mt-3 text-sm text-muted">
            This list is a guide. eSIM support can depend on the country or
            carrier your phone was bought from, so the checks below are the
            surest way to know.
          </p>
        </section>

        <section className="mt-10 grid gap-4 sm:grid-cols-2">
          {checks.map((c) => (
            <div
              key={c.title}
              className="rounded-2xl border border-line bg-card p-5"
            >
              <h2 className="font-semibold">{c.title}</h2>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted">
                {c.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </div>
          ))}
        </section>

        <section className="mt-10 rounded-2xl border border-line bg-card p-6">
          <h2 className="font-semibold">Is my phone unlocked?</h2>
          <p className="mt-2 text-sm text-muted">
            A locked phone only works with the carrier that sold it, so a travel
            eSIM won&apos;t connect.
          </p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted">
            <li>
              <strong className="text-ink">iPhone:</strong> Settings &gt;
              General &gt; About &gt; Carrier Lock. It should say &quot;No SIM
              restrictions&quot;.
            </li>
            <li>
              <strong className="text-ink">Android:</strong> ask your carrier,
              or try a SIM from another carrier. Phones bought outright are
              usually unlocked.
            </li>
          </ul>
        </section>

        <div className="mt-10 flex flex-col gap-3 rounded-2xl bg-brand-soft p-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-medium text-brand">
            Your phone is ready? Pick a plan for your trip.
          </p>
          <Link
            href="/destinations"
            className="rounded-xl bg-brand px-5 py-3 text-center font-semibold text-white hover:bg-brand-hover"
          >
            Browse destinations
          </Link>
        </div>
      </div>
    </>
  );
}
