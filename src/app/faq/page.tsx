import type { Metadata } from "next";
import Link from "next/link";
import { STORE_NAME, SUPPORT_EMAIL } from "@/lib/config";
import { pageMeta } from "@/lib/seo";
import { JsonLd } from "@/components/json-ld";
import { Spelled } from "@/components/spelling";

export const metadata: Metadata = pageMeta({
  title: "Travel eSIM FAQ: installing, activation and refunds",
  description:
    "Answers about buying, installing and using a travel eSIM: phone compatibility, when your plan starts, installing only once, refunds and the restocking fee.",
  path: "/faq",
});

type Faq = { id: string; q: string; a: string[] };

const sections: { title: string; items: Faq[] }[] = [
  {
    title: "Before you buy",
    items: [
      {
        id: "what-is-esim",
        q: "What is an eSIM?",
        a: [
          "An eSIM is a digital SIM card built into your phone. Instead of inserting a plastic SIM, you install a mobile data plan by scanning a QR code.",
        ],
      },
      {
        id: "compatible",
        q: "Will it work on my phone?",
        a: [
          "Your phone must support eSIM and be carrier-unlocked. Most recent iPhones, Google Pixels and Samsung Galaxy phones support eSIM.",
          "To check on iPhone, go to Settings > Cellular (or Mobile Data) and look for Add eSIM. On Android, look under Settings > Network & internet > SIMs. If you're unsure whether your phone is unlocked, ask your carrier before you buy.",
        ],
      },
      {
        id: "keep-number",
        q: "Can I keep my regular phone number?",
        a: [
          "Yes. Your eSIM is added as a second line. Your main SIM stays on your phone for calls and texts, and the eSIM handles mobile data. Calls and texts on your main line may still be billed by your home carrier while you travel.",
        ],
      },
      {
        id: "calls-sms",
        q: "Do plans include calls and texts?",
        a: [
          "Our plans are data only, with no local phone number. You can still use apps like WhatsApp, FaceTime and iMessage over data.",
        ],
      },
      {
        id: "daily-plans",
        q: "What is a daily plan?",
        a: [
          'Plans marked "Daily plan" give you a set amount of high-speed data for the number of days shown on the plan page. Check the data amount and validity on the plan page before you buy.',
        ],
      },
      {
        id: "payment",
        q: "How do I pay?",
        a: [
          "Checkout is handled securely by Stripe. You can pay by card, and by Apple Pay or Google Pay where your device supports them. Prices are in US dollars.",
        ],
      },
    ],
  },
  {
    title: "Getting and installing your eSIM",
    items: [
      {
        id: "delivery",
        q: "When do I get my eSIM?",
        a: [
          "Right after payment. Your QR code appears on the confirmation page, usually within a minute. Bookmark that page: it is your copy of the QR code. Your Stripe payment receipt is emailed to you but does not contain the QR code. If you lose the page, use Find My eSIM with your order number or your eSIM's ICCID, plus the email you paid with.",
        ],
      },
      {
        id: "install",
        q: "How do I install it?",
        a: [
          "Install it before you leave, while you're on Wi-Fi. Either scan the QR code from another screen, or open the confirmation page on your phone and tap Install on iPhone or Install on Android. You can also enter the SM-DP+ address and activation code manually; both are shown under Enter details manually.",
          'Give the new line a name like "Travel" so it\'s easy to find.',
        ],
      },
      {
        id: "when-starts",
        q: "When does my plan start?",
        a: [
          "Your plan's validity starts when the eSIM first connects to a supported network at your destination, not when you buy or install it.",
        ],
      },
      {
        id: "on-arrival",
        q: "What do I do when I land?",
        a: [
          "Turn on the eSIM line, set it as your line for mobile data, and turn on data roaming for that line. Data roaming on the eSIM is free; it's how the eSIM connects to local partner networks.",
        ],
      },
      {
        id: "usage",
        q: "How do I check how much data I have left?",
        a: [
          "Your order page shows the data left, days left and when your plan ends, once the eSIM is active. Open it from your bookmark or from Find My eSIM. The numbers can run a few hours behind.",
          "Your phone also tracks it. On iPhone, go to Settings > Cellular (or Mobile Data) and look at the data used by the eSIM line. On Android, go to Settings > Network & internet > SIMs, choose the eSIM, then open its data usage. Menu names vary by phone maker.",
          "Your phone shows data used, not data left, so compare it with your plan's data amount. The count adds up from the last time the statistics were reset, so reset them before your trip (on iPhone, Reset Statistics is at the bottom of the Cellular screen). Your phone's count can differ slightly from the network's.",
        ],
      },
      {
        id: "lost-order",
        q: "I lost my order page. How do I get my QR code back?",
        a: [
          "Use Find My eSIM. Enter your order number (it starts with ALL-ORD) or your eSIM's ICCID, plus the email you paid with, and accept the Terms and Privacy Policy.",
          "The ICCID is the 18 to 22 digit number of your eSIM, usually starting with 89. On iPhone, find it in Settings > General > About, under your Travel line. On Android, look under Settings > About phone > SIM status (or Status information > SIM card status on Samsung), then choose the eSIM. It is also printed on the eSIM image you saved from your order page.",
        ],
      },
      {
        id: "delete",
        q: "Can I delete and reinstall the eSIM, or move it to another phone?",
        a: [
          "No. Each eSIM can be installed only once, on one device, and it can't be transferred to another phone. Install it on the phone you'll travel with.",
          "If the eSIM is removed or deleted from your device, it can't be recovered and is considered void. No replacement will be issued, so keep it on your phone until your trip is over.",
        ],
      },
    ],
  },
  {
    title: "Orders and refunds",
    items: [
      {
        id: "refunds",
        q: "What is your refund policy?",
        a: [
          "No refunds or exchanges once an eSIM has been installed or activated on any device.",
          "If you ask for a refund before your eSIM has been installed or activated, we refund your payment minus a 20% restocking fee. Contact us with your order number to request one.",
          "Refunds go back to the card or wallet you paid with and can take 5 to 10 business days to appear on your statement.",
          "Please check that your phone is unlocked and supports eSIM, and that the plan covers your destination, before you buy.",
        ],
      },
      {
        id: "not-issued",
        q: "What if my eSIM can't be issued?",
        a: [
          "If we can't issue your eSIM after you pay, or we cancel your order, we refund your payment in full automatically, with no restocking fee. If only some of the eSIMs in your order can be issued, we refund the missing ones the same way. The confirmation page shows the status of your refund.",
        ],
      },
      {
        id: "multiple",
        q: "Can I buy more than one eSIM?",
        a: [
          "Yes. Each quantity in your cart is a separate eSIM with its own QR code, so you can buy one for each person traveling with you.",
        ],
      },
    ],
  },
];

export default function FaqPage() {
  const all = sections.flatMap((s) => s.items);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: all.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a.join(" ") },
    })),
  };

  return (
    <div className="mx-auto max-w-3xl px-4 pt-12 sm:px-6">
      <JsonLd data={jsonLd} />
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        Frequently Asked Questions
      </h1>
      <p className="mt-2 text-muted">
        Everything you need to know about buying and using a travel eSIM from{" "}
        {STORE_NAME}.
      </p>

      <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
        <strong className="font-semibold">
          No refunds once an eSIM is installed or activated.
        </strong>{" "}
        Earlier refunds carry a 20% restocking fee.{" "}
        <a href="#refunds" className="underline underline-offset-2">
          Read the refund policy
        </a>
        .
      </div>

      {sections.map((section) => (
        <section key={section.title} className="mt-10">
          <h2 className="mb-3 text-lg font-semibold tracking-tight">
            {section.title}
          </h2>
          <div className="divide-y divide-line rounded-2xl border border-line bg-card">
            {section.items.map((f) => (
              <details
                key={f.id}
                id={f.id}
                className="group scroll-mt-24 px-5 py-4"
                open={f.id === "refunds"}
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                  <Spelled>{f.q}</Spelled>
                  <span
                    aria-hidden
                    className="shrink-0 text-xl leading-none text-muted transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted">
                  {f.a.map((p) => (
                    <p key={p}>
                      <Spelled>{p}</Spelled>
                    </p>
                  ))}
                </div>
              </details>
            ))}
          </div>
        </section>
      ))}

      <section className="mt-10 rounded-2xl border border-line bg-card p-6">
        <h2 className="font-semibold">Still have a question?</h2>
        <p className="mt-1 text-sm text-muted">
          {SUPPORT_EMAIL ? (
            <>
              Email us at{" "}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="font-medium text-brand underline-offset-2 hover:underline"
              >
                {SUPPORT_EMAIL}
              </a>
              . If it&apos;s about an order, include your order number from the
              confirmation page.
            </>
          ) : (
            <>
              Contact us and include your order number from the confirmation
              page.
            </>
          )}
        </p>
        <Link
          href="/"
          className="mt-4 inline-block text-sm font-medium text-brand hover:underline"
        >
          ← Browse destinations
        </Link>
      </section>
    </div>
  );
}
