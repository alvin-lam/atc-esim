import type { Metadata } from "next";
import Link from "next/link";
import { STORE_NAME, SUPPORT_EMAIL } from "@/lib/config";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Contact Us",
  description: `Get help with your ${STORE_NAME} order: installing your eSIM, finding your QR code, or questions before you buy.`,
  path: "/contact",
});

/** How quickly we reply. Change this if it doesn't match how you work. */
const REPLY_TIME = "We aim to reply within 1–2 business days.";

const quickHelp = [
  {
    href: "/find-my-esim",
    title: "Lost your QR code?",
    text: "Get back to your order page with your order number and email.",
  },
  {
    href: "/install-guide",
    title: "Installing your eSIM",
    text: "Step-by-step help for iPhone and Android.",
  },
  {
    href: "/compatibility",
    title: "Will it work on my phone?",
    text: "Check eSIM support and whether your phone is unlocked.",
  },
  {
    href: "/faq#refunds",
    title: "Refund Policy",
    text: "No refunds once an eSIM is installed or activated. Earlier refunds carry a 20% restocking fee.",
  },
];

export default function ContactPage() {
  const mailto = SUPPORT_EMAIL
    ? `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Help with my eSIM order")}&body=${encodeURIComponent(
        "Order number (if you have one):\nPhone model:\nWhat happened:\n",
      )}`
    : null;

  return (
    <div className="mx-auto max-w-3xl px-4 pt-12 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        Contact Us
      </h1>
      <p className="mt-2 text-muted">
        Questions about a plan or help with your eSIM? We&apos;re here to help.
      </p>

      <section className="mt-8 rounded-2xl border border-line bg-card p-6">
        <h2 className="text-lg font-semibold">Email us</h2>
        {SUPPORT_EMAIL && mailto ? (
          <>
            <a
              href={mailto}
              className="mt-3 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 font-semibold text-white transition hover:bg-brand-hover"
            >
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className="size-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path
                  d="m3 7 9 6 9-6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Send us an email
            </a>
            <p className="mt-3 text-sm text-muted">{REPLY_TIME}</p>
          </>
        ) : (
          <p className="mt-2 text-muted">
            Our support email will be listed here soon.
          </p>
        )}

        <h3 className="mt-6 text-sm font-semibold">
          To help us help you faster, include:
        </h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
          <li>
            your order number (it starts with &quot;ALL-ORD&quot;), if you have
            one;
          </li>
          <li>the email address you paid with;</li>
          <li>your phone model, for example iPhone 15 or Galaxy S24;</li>
          <li>where you are, and a screenshot of any error message.</li>
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">Quick help</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {quickHelp.map((h) => (
            <li key={h.href}>
              <Link
                href={h.href}
                className="block h-full rounded-2xl border border-line bg-card p-5 transition hover:border-ink/25 hover:shadow-sm"
              >
                <span className="font-medium">{h.title}</span>
                <span className="mt-1 block text-sm text-muted">{h.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
