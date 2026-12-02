import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import { CartProvider } from "@/components/cart";
import { CartLink } from "@/components/cart-link";
import { BackToTop } from "@/components/back-to-top";
import { SITE_NAME, STORE_NAME } from "@/lib/config";
import { SITE_DESCRIPTION, SITE_URL } from "@/lib/seo";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

// Site-wide defaults. Canonical URLs are set per page (see pageMeta), never here,
// or every page would inherit the home page's canonical.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_US" },
  twitter: { card: "summary_large_image" },
  // No site-wide robots tag: pages are indexable by default, and pages that
  // shouldn't be (cart, checkout, 404) add their own "noindex".
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <CartProvider>
          <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/85 backdrop-blur">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
              <Link
                href="/"
                className="flex min-w-0 items-center gap-2.5 text-base leading-tight font-semibold tracking-tight sm:text-lg"
              >
                <Image src="/logo.png" alt="" width={40} height={40} priority className="size-10 shrink-0" />
                {/* Two lines: the business name, then "eSIM". */}
                {/* The name stays on one line; it steps down a size on the narrowest phones to fit. */}
                <span className="min-w-0 max-[389px]:text-[15px]">
                  <span className="block whitespace-nowrap">{STORE_NAME.replace(/\s*eSIM$/i, "")}</span>
                  {/eSIM$/i.test(STORE_NAME) && <span className="block">eSIM</span>}
                </span>
              </Link>
              <nav className="flex items-center gap-1 sm:gap-4">
                <Link href="/destinations" className="hidden rounded-full px-3 py-2 text-sm text-muted hover:text-ink sm:block">
                  Destinations
                </Link>
                <Link href="/#regions" className="hidden rounded-full px-3 py-2 text-sm text-muted hover:text-ink sm:block">
                  Regional Plans
                </Link>
                <Link href="/#global" className="hidden rounded-full px-3 py-2 text-sm text-muted hover:text-ink lg:block">
                  Global Plans
                </Link>
                <Link href="/#how" className="hidden rounded-full px-3 py-2 text-sm text-muted hover:text-ink md:block">
                  How it works
                </Link>
                <Link href="/faq" className="hidden rounded-full px-3 py-2 text-sm text-muted hover:text-ink sm:block">
                  FAQ
                </Link>
                <CartLink />
              </nav>
            </div>
          </header>
          <main className="flex-1">{children}</main>
          <footer className="mt-20 border-t border-line">
            <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-10 text-sm text-muted sm:flex-row sm:justify-between sm:px-6">
              <div className="space-y-1">
                <p>
                  © {new Date().getFullYear()}{" "}
                  <a href="https://alltripsconsidered.com/" className="hover:text-ink hover:underline">
                    All Trips Considered
                  </a>
                  . All rights reserved.
                </p>
                <p>Prices in USD. Your phone must be unlocked and eSIM-compatible.</p>
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                <Link href="/faq" className="hover:text-ink">
                  FAQ
                </Link>
                <Link href="/compatibility" className="hover:text-ink">
                  Compatibility
                </Link>
                <Link href="/install-guide" className="hover:text-ink">
                  Install Guide
                </Link>
                <Link href="/find-my-esim" className="hover:text-ink">
                  Find My eSIM
                </Link>
                <Link href="/contact" className="hover:text-ink">
                  Contact Us
                </Link>
                <Link href="/faq#refunds" className="hover:text-ink">
                  Refund Policy
                </Link>
                <Link href="/terms" className="hover:text-ink">
                  Terms of Service
                </Link>
                <Link href="/privacy" className="hover:text-ink">
                  Privacy Policy
                </Link>
              </div>
            </div>
          </footer>
          <BackToTop />
        </CartProvider>
      </body>
    </html>
  );
}
