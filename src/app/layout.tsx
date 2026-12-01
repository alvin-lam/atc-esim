import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { CartProvider } from "@/components/cart";
import { CartLink } from "@/components/cart-link";
import { STORE_NAME, SUPPORT_EMAIL } from "@/lib/config";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: `${STORE_NAME} · Travel data in 170+ countries`, template: `%s · ${STORE_NAME}` },
  description: "Buy a travel eSIM in minutes. Instant QR code delivery, no roaming fees, no physical SIM.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <CartProvider>
          <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/85 backdrop-blur">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
              <Link href="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
                <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-brand text-sm font-bold text-white">
                  {STORE_NAME.slice(0, 1)}
                </span>
                {STORE_NAME}
              </Link>
              <nav className="flex items-center gap-1 sm:gap-4">
                <Link href="/destinations" className="hidden rounded-full px-3 py-2 text-sm text-muted hover:text-ink sm:block">
                  Destinations
                </Link>
                <Link href="/#regions" className="hidden rounded-full px-3 py-2 text-sm text-muted hover:text-ink sm:block">
                  Regional plans
                </Link>
                <Link href="/#how" className="hidden rounded-full px-3 py-2 text-sm text-muted hover:text-ink md:block">
                  How it works
                </Link>
                <CartLink />
              </nav>
            </div>
          </header>
          <main className="flex-1">{children}</main>
          <footer className="mt-20 border-t border-line">
            <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-10 text-sm text-muted sm:flex-row sm:justify-between sm:px-6">
              <p>
                © {STORE_NAME}. Prices in USD. Your phone must be unlocked and eSIM-compatible.
              </p>
              {SUPPORT_EMAIL && (
                <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-ink">
                  {SUPPORT_EMAIL}
                </a>
              )}
            </div>
          </footer>
        </CartProvider>
        <SpeedInsights />
      </body>
    </html>
  );
}
