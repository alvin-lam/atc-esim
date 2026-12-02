import type { Metadata } from "next";
import Link from "next/link";
import { InstallGuide } from "./guide";
import { MockupBanner } from "@/components/mockup-banner";

// Mockup: kept out of search results until it's reviewed and published.
export const metadata: Metadata = { title: "How to install your eSIM", robots: { index: false, follow: false } };

export default function InstallGuidePage() {
  return (
    <>
      <MockupBanner note="Steps and layout for review. Screenshot slots would be filled with real phone screenshots before publishing." />
      <div className="mx-auto max-w-3xl px-4 pt-12 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">How to install your eSIM</h1>
        <p className="mt-2 text-muted">
          Two steps: install it at home on Wi-Fi, then switch it on when you land. Choose your phone:
        </p>
        <div className="mt-6">
          <InstallGuide />
        </div>
        <p className="mt-10 text-sm text-muted">
          Still stuck?{" "}
          <Link href="/contact" className="font-medium text-brand underline underline-offset-2">
            Contact us
          </Link>{" "}
          with your order number and phone model. Lost your QR code? Use{" "}
          <Link href="/find-my-esim" className="font-medium text-brand underline underline-offset-2">
            Find my eSIM
          </Link>
          .
        </p>
      </div>
    </>
  );
}
