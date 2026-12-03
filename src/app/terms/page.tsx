import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal-page";
import { LEGAL } from "@/lib/legal";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Terms",
  description: `The terms for buying and using travel eSIMs from ${LEGAL.business}, including one-time installation, our refund policy and restocking fee.`,
  path: "/terms",
});

function Contact() {
  return LEGAL.contactEmail ? (
    <>
      email us at{" "}
      <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>
    </>
  ) : (
    <>contact us using the details on our website</>
  );
}

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms"
      effective={LEGAL.termsEffective}
      intro={
        <p>
          These terms apply when you use {LEGAL.site} and buy a travel eSIM from{" "}
          {LEGAL.business} (&quot;we&quot;, &quot;us&quot;). By placing an
          order, you agree to these terms. Please read them, especially the{" "}
          <a
            href="#refunds"
            className="text-brand underline underline-offset-2"
          >
            refund policy
          </a>
          , before you buy.
        </p>
      }
      sections={[
        {
          id: "service",
          heading: "What we sell",
          body: (
            <p>
              We sell prepaid mobile data plans delivered as eSIMs, for use
              while traveling. Each eSIM is issued by our network partner and
              connects to local mobile networks at your destination. The
              coverage, speed and networks listed for each plan depend on those
              local carriers, and can vary by location and over time.
            </p>
          ),
        },
        {
          id: "device",
          heading: "Your device",
          body: (
            <p>
              You are responsible for making sure your phone or tablet supports
              eSIM and is carrier-unlocked before you buy. An eSIM can be
              installed only once, on one device, and can&apos;t be transferred
              to another device. An eSIM that is removed or deleted from a
              device can&apos;t be recovered and is void, and no replacement is
              issued. If your device turns out to be locked or not compatible,
              the refund policy below applies.
            </p>
          ),
        },
        {
          id: "orders",
          heading: "Orders and payment",
          body: (
            <>
              <p>
                Prices are shown in US dollars and include any fees we charge.
                Payment is taken by our payment processor, Stripe, when you
                check out. Your order is confirmed once payment succeeds and
                your eSIM has been issued.
              </p>
              <p>
                We may refuse or cancel an order, for example if a plan becomes
                unavailable, a price was shown in error, or we suspect fraud. If
                we cancel an order after you have paid, we refund you in full.
              </p>
            </>
          ),
        },
        {
          id: "delivery",
          heading: "Delivery of your eSIM",
          body: (
            <p>
              After payment, your eSIM&apos;s QR code and installation details
              appear on your order confirmation page. Bookmark that page,
              because it is your copy of the QR code. Keep it private: anyone
              with your QR code can install your eSIM, and we are not
              responsible for an eSIM installed by someone you shared it with.
            </p>
          ),
        },
        {
          id: "use",
          heading: "Activation and validity",
          body: (
            <>
              <p>
                Your plan&apos;s validity period starts when the eSIM first
                connects to a supported network at your destination, as
                described on the plan page. Data allowances, validity periods
                and any daily limits are shown on each plan page.
              </p>
              <p>
                Unused data does not roll over and expires at the end of the
                validity period. Plans are for personal use while traveling and
                may not be resold.
              </p>
            </>
          ),
        },
        {
          id: "refunds",
          heading: "Refund policy",
          body: (
            <>
              <p>
                <strong>
                  We do not offer refunds or exchanges once an eSIM has been
                  installed or activated on any device.
                </strong>
              </p>
              <p>
                If you ask for a refund before your eSIM has been installed or
                activated on any device, we refund your payment minus a 20%
                restocking fee. To request one, <Contact /> and include your
                order number.
              </p>
              <p>
                If we cannot issue your eSIM after you pay, or we cancel your
                order, we refund your payment in full automatically, with no
                restocking fee. If only some of the eSIMs in your order can be
                issued, we refund the missing ones automatically in the same
                way.
              </p>
              <p>
                Refunds go back to the card or wallet you paid with and can take
                5 to 10 business days to appear on your statement.
              </p>
            </>
          ),
        },
        {
          id: "acceptable-use",
          heading: "Acceptable use",
          body: (
            <p>
              You agree to use your eSIM lawfully and in line with the fair-use
              rules of the local networks it connects to. We or our network
              partner may suspend an eSIM that is used for fraud, abuse or
              unlawful activity, without refund.
            </p>
          ),
        },
        {
          id: "availability",
          heading: "Service availability",
          body: (
            <p>
              Mobile networks can be affected by outages, coverage gaps,
              congestion and other conditions outside our control. We provide
              the website and plans &quot;as is&quot; and do not guarantee
              uninterrupted service or a particular speed, to the extent the law
              allows.
            </p>
          ),
        },
        {
          id: "liability",
          heading: "Limitation of liability",
          body: (
            <p>
              To the extent the law allows, we are not liable for indirect or
              consequential losses, such as lost profits, missed connections or
              travel costs. Our total liability for any claim related to an
              order is limited to the amount you paid for that order. Nothing in
              these terms limits rights you have under consumer protection laws
              that cannot be excluded.
            </p>
          ),
        },
        {
          id: "privacy",
          heading: "Privacy",
          body: (
            <p>
              Our <Link href="/privacy">Privacy</Link> page explains how we
              collect and use your information.
            </p>
          ),
        },
        {
          id: "changes",
          heading: "Changes to these terms",
          body: (
            <p>
              We may update these terms from time to time. The version on this
              page when you place an order applies to that order.
            </p>
          ),
        },
        {
          id: "contact",
          heading: "Contact us",
          body: (
            <p>
              For questions about these terms or your order, <Contact />.
            </p>
          ),
        },
      ]}
    />
  );
}
