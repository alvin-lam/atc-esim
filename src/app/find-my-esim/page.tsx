import type { Metadata } from "next";
import Link from "next/link";
import { FindEsimForm } from "./find-form";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Find my eSIM",
  description: "Lost your eSIM QR code? Enter your order number and the email you paid with to get back to your order page.",
  path: "/find-my-esim",
});

export default function FindMyEsimPage() {
  return (
    <div className="mx-auto max-w-xl px-4 pt-12 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Find my eSIM</h1>
      <p className="mt-2 text-muted">
        Lost your QR code? Enter your order number and the email you paid with, and we&apos;ll take you back to your
        order page.
      </p>

      <div className="mt-8 rounded-2xl border border-line bg-card p-6">
        <FindEsimForm />
      </div>

      <div className="mt-8 space-y-3 text-sm text-muted">
        <p>
          <strong className="font-medium text-ink">Where&apos;s my order number?</strong> It looks like &quot;ATC-K7Q4-9XPM&quot; (older orders start with &quot;ALL-ORD&quot;) and
          is shown at the top of your order page after payment.
        </p>
        <p>
          <strong className="font-medium text-ink">Just bought?</strong> New orders can take a minute or two to appear
          here.
        </p>
        <p>
          Can&apos;t find it?{" "}
          <Link href="/contact" className="font-medium text-brand underline underline-offset-2">
            Contact us
          </Link>{" "}
          with the email you paid with and the date of your purchase.
        </p>
      </div>
    </div>
  );
}
