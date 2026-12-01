# ATC eSIM storefront

A Next.js storefront that sells travel eSIMs from the ROAM eSIM partner API and takes payment with Stripe Checkout.

## What it does

- **Catalog:** about 880 plans across 170+ countries and 20 multi-country regions, loaded from the ROAM API and cached for an hour.
- **Browse:** home page search, popular destinations, an A to Z country list, country and region pages with duration filters, and plan detail pages.
- **Cart:** stored in the browser. Prices are always re-checked on the server at checkout.
- **Checkout:** Stripe Checkout charges the customer the ROAM retail price.
- **Fulfillment:** after payment, the server places the ROAM order and shows the QR code, an "Install on iPhone/Android" link, and the manual SM-DP+ details.

## How an order flows

1. `POST /api/checkout` validates the cart against the catalog. It also checks that your ROAM balance covers the wholesale cost. If it doesn't, checkout is refused before any card is charged.
2. The customer pays on Stripe's hosted page.
3. Fulfillment runs from both the Stripe webhook and the success page. It is idempotent:
   - the ROAM order uses `idempotencyKey = stripe-<checkout session id>`, so it is placed once;
   - the ROAM order id is saved on the Stripe PaymentIntent's metadata.
4. If ROAM rejects the order permanently (for example, insufficient balance or a changed price), the customer is **refunded automatically**. Temporary errors (timeouts, 5xx, rate limits) are retried through Stripe's webhook retries.
5. The success page (`/checkout/success?session_id=…`) polls until the eSIM is ready and shows the QR code.

The Stripe session id in the success URL acts as the access token for the QR code, the same way Stripe's own receipt links work.

## Setup

```bash
cp .env.example .env.local
npm install
npm run dev
```

| Variable | Purpose |
| --- | --- |
| `ROAM_API_KEY` | ROAM partner API key. Server-side only. |
| `ROAM_API_BASE_URL` | Defaults to `https://partner.weroam.xyz/api`. |
| `STRIPE_SECRET_KEY` | Stripe secret key (`sk_test_…` while testing). |
| `STRIPE_WEBHOOK_SECRET` | Signing secret for the webhook below. |
| `NEXT_PUBLIC_SITE_URL` | Public URL used for Stripe redirects. |
| `NEXT_PUBLIC_STORE_NAME` | Store name shown in the header. Defaults to "ATC eSIM". |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Shown on failure screens and in the footer. |

### Stripe webhook

Create an endpoint at `https://<your-domain>/api/stripe/webhook` that listens for:

- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`

For local testing:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

### Before going live

- **Top up your ROAM balance.** Checkout stays closed while the balance is below an order's wholesale cost.
- **Ask ROAM for scopes you may want later.** The current key cannot read data packs (`packs:read`).
- **Email delivery.** Customers see their QR code on the success page and get Stripe's receipt. The receipt does not contain the QR code. Add an email provider if you want to send it.

## Deploy to Cloudflare Workers

The app runs on Cloudflare Workers through the [OpenNext adapter](https://opennext.js.org/cloudflare). Cached pages and the catalog are stored in an R2 bucket named `atc-esim-cache` (see `wrangler.jsonc`).

```bash
npx wrangler login
npx wrangler r2 bucket create atc-esim-cache
npx wrangler secret put ROAM_API_KEY
npx wrangler secret put STRIPE_SECRET_KEY
npx wrangler secret put STRIPE_WEBHOOK_SECRET
ROAM_API_KEY=... npm run deploy
```

`ROAM_API_KEY` is needed twice: as a Worker secret for live requests, and in the shell for the build, which prerenders pages from the catalog. Set `NEXT_PUBLIC_*` variables in the shell before `npm run deploy`, because they are baked in at build time.

To test in Cloudflare's local runtime first, copy `.dev.vars.example` to `.dev.vars`, fill it in, and run `npm run preview`.

Cloudflare doesn't fully support Next.js Cache Components yet, so this app uses classic caching (`unstable_cache` and `revalidate`).

## Notes

- The ROAM API sends duplicate `Access-Control-Allow-Origin` headers, which browsers reject. All ROAM calls therefore run on the server, which also keeps the key private.
- The ROAM API allows 8 requests per second. Catalog pages are fetched one at a time with retry on HTTP 429.
- Retail prices come from ROAM's `retailPriceCents` (or `promotionalPriceCents` when set). Wholesale prices never reach the browser.
- This project uses Next.js 16. See `AGENTS.md`.
