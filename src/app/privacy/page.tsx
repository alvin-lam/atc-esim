import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal-page";
import { LEGAL } from "@/lib/legal";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Privacy",
  description: `How ${LEGAL.business} collects, uses and protects your information when you browse and buy travel eSIMs.`,
  path: "/privacy",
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

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy"
      effective={LEGAL.privacyEffective}
      intro={
        <p>
          This policy explains what information {LEGAL.business}{" "}
          (&quot;we&quot;, &quot;us&quot;) collects when you visit {LEGAL.site}{" "}
          and buy a travel eSIM, how we use it, and the choices you have. We
          collect only what we need to sell you an eSIM and deliver it.
        </p>
      }
      sections={[
        {
          id: "collect",
          heading: "Information we collect",
          body: (
            <>
              <p>
                <strong>When you browse.</strong> We don&apos;t require an
                account. The plans in your cart are stored in your own browser
                (local storage) and are not sent to us until you check out. Our
                hosting provider automatically records technical information
                such as your IP address, browser type and the pages requested,
                which we use to run and secure the site.
              </p>
              <p>
                <strong>When you buy.</strong> Payment is handled by Stripe on
                its secure checkout page. Stripe collects your email address and
                payment details, and may also ask for your name and billing
                address. We receive these details and your order details from
                Stripe. We never see or store your full card number.
              </p>
              <p>
                <strong>Your eSIM.</strong> When you order, our network partner
                issues your eSIM. Its details, such as the ICCID and activation
                code, are linked to your order so we can show you your QR code.
              </p>
              <p>
                <strong>When you contact us.</strong> If you email us, we keep
                your message and our reply so we can help you.
              </p>
            </>
          ),
        },
        {
          id: "use",
          heading: "How we use your information",
          body: (
            <>
              <p>We use your information to:</p>
              <ul>
                <li>process your payment and place your eSIM order;</li>
                <li>show your QR code on your order confirmation page;</li>
                <li>answer your questions and provide support;</li>
                <li>issue refunds where our terms provide for them;</li>
                <li>prevent fraud and keep the site secure; and</li>
                <li>meet our legal, tax and accounting obligations.</li>
              </ul>
              <p>
                We do not sell your personal information, and we do not send you
                marketing emails. The only automatic email you receive is your
                payment receipt from Stripe.
              </p>
            </>
          ),
        },
        {
          id: "share",
          heading: "Who we share it with",
          body: (
            <>
              <p>
                We share information only with the service providers we need to
                run the store:
              </p>
              <ul>
                <li>
                  <strong>Stripe</strong> processes payments and collects your
                  payment details under{" "}
                  <a
                    href="https://stripe.com/privacy"
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    Stripe&apos;s privacy policy
                  </a>
                  .
                </li>
                <li>
                  <strong>Our eSIM network partner</strong> receives the plans
                  and quantities you ordered so it can issue your eSIM. We do
                  not send it your name, email address or payment details.
                </li>
                <li>
                  <strong>Vercel</strong> hosts the website.
                </li>
              </ul>
              <p>
                We may also disclose information if the law requires it, or to
                protect our rights, our customers or others from fraud or harm.
              </p>
            </>
          ),
        },
        {
          id: "cookies",
          heading: "Cookies and similar technologies",
          body: (
            <p>
              We do not use advertising or analytics cookies. Your
              browser&apos;s local storage keeps two things: your cart, and
              whether you ticked the install checkbox on your order page, so you
              don&apos;t have to tick it again. Neither is sent to us, and you
              can clear both at any time in your browser settings. Stripe&apos;s
              checkout page uses its own cookies to process payments and prevent
              fraud.
            </p>
          ),
        },
        {
          id: "retention",
          heading: "How long we keep it",
          body: (
            <p>
              We keep order information for as long as needed to provide your
              eSIM and support, and to meet legal, tax and accounting
              requirements. We then delete it or make it anonymous.
            </p>
          ),
        },
        {
          id: "security",
          heading: "Security",
          body: (
            <p>
              Our website uses encrypted connections (HTTPS), and payments are
              handled by Stripe, a certified payment processor. Your order page
              can be opened only with the unique link from your checkout, or
              with your order number together with the email you paid with.
              Treat these and your QR code like a password: anyone who has them
              can install your eSIM. No method of transmission or storage is
              completely secure, but we work to protect your information.
            </p>
          ),
        },
        {
          id: "rights",
          heading: "Your rights and choices",
          body: (
            <>
              <p>
                Depending on where you live, you may have the right to ask for
                access to the personal information we hold about you, to correct
                it, or to delete it. To make a request, <Contact />. We will
                respond within the time required by law. We may need to keep
                some information, such as records of your purchase, to meet
                legal obligations.
              </p>
              <p>
                <strong>California residents.</strong> We do not sell personal
                information or share it for cross-context behavioral
                advertising.
              </p>
              <p>
                <strong>Visitors from the EU and UK.</strong> We process your
                information to perform our contract with you (selling and
                delivering your eSIM), to meet legal obligations, and for our
                legitimate interest in preventing fraud. You may also lodge a
                complaint with your local data protection authority.
              </p>
            </>
          ),
        },
        {
          id: "international",
          heading: "International transfers",
          body: (
            <p>
              We are based in the United States, and our service providers may
              process information in the United States and other countries. By
              using the site, you understand that your information may be
              processed outside your country.
            </p>
          ),
        },
        {
          id: "children",
          heading: "Children",
          body: (
            <p>
              Our store is not directed to children under 16, and we do not
              knowingly collect information from them. If you believe a child
              has given us personal information, <Contact /> and we will delete
              it.
            </p>
          ),
        },
        {
          id: "changes",
          heading: "Changes to this policy",
          body: (
            <p>
              We may update this policy from time to time. We will post the new
              version on this page with a new effective date. Please also see
              our <Link href="/terms">Terms</Link>.
            </p>
          ),
        },
        {
          id: "contact",
          heading: "Contact us",
          body: (
            <p>
              For questions about this policy or your information, <Contact />.
            </p>
          ),
        },
      ]}
    />
  );
}
