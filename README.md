# All Trips Considered eSIM storefront

A Next.js storefront that sells travel eSIMs from the ROAM eSIM partner API and takes payment with Stripe Checkout.

## What it does

- **Catalog:** about 880 plans across 166 countries and territories and 19 regions (regional and global plans), loaded from the ROAM API and cached for an hour.
- **Header:** an **eSIM Plans** menu (Destination for the country list at `/destinations`, Regional, Global), How It Works, Find My eSIM and FAQ, plus the cart (`src/components/site-nav.tsx`). The menu opens on hover with a mouse and on click or tap otherwise; Esc or a click elsewhere closes it, and Esc returns focus to the button. On tablets How It Works is hidden. On phones and small tablets (under 768 px) a Menu button next to the cart holds every link. Both menus are in the page's HTML while closed (hidden, not left out), so search engines still follow every link.
- **Footer:** Compatibility, Install Guide, Contact Us, Refund Policy, Terms and Privacy. FAQ and Find My eSIM are in the header instead.
- **Browse:** home page search (by name, alias, or 2- and 3-letter country code; the former Netherlands Antilles islands also match BQ/BES and the old AN/ANT), popular destinations, Regional Plans grouped into eight continent boxes (Africa, Asia, Europe, Middle East, North America, Caribbean, Oceania, South America; `src/lib/continents.ts` maps each region slug to a continent, and a new ROAM region not listed there appears under "More regions"). Clicking a box with several regions opens a pop-up (`<dialog>`, `src/components/continent-boxes.tsx`) with that continent's region cards; a box with only one region (today Africa, North America, Caribbean, Oceania and South America) opens that region's page directly. The pop-up closes with ×, Esc or a click outside, and its links stay in the page for search engines (the home page also shows the eSIM artwork, `public/hero-esim.png`, beside the headline on wide screens only), an A to Z country list, country and region pages, and plan detail pages.
- **Data usage:** each eSIM card on the order page has a usage panel above the QR code: data left out of the plan's total, days left, the end date, and when ROAM last updated the numbers (they run a few hours behind), with a Refresh button. It shows "Not active yet" before the eSIM first connects, "Today's data" for daily plans, an amber bar and a note to buy a second plan at 80% used, and separate states for used up, expired and canceled. The page loads it from `/api/orders/<session id>/usage`, which, like the order route, uses the Checkout Session id as the access token, looks up only that order's eSIMs, and is rate limited. ROAM's single eSIM view has no usage, so `src/lib/usage.ts` searches ROAM's eSIM list by ICCID. Because the order page is also where Find My eSIM leads, buyers reach their usage with their order number and email.
- **Install confirmation:** the install buttons sit under the "Don't delete this eSIM" warning and stay grayed out until the buyer ticks "I understand this eSIM can be installed only once, and I won't delete it from my phone. Installed eSIMs can't be refunded or exchanged; see the Refund Policy." The Refund Policy link opens the FAQ's refund answer in a new tab, so the order page stays open and the box stays as it was. The tick is remembered on that device. The QR code itself stays visible, so it can still be scanned from another screen.
- **Trust line:** under the home page search: "QR code right after payment · Secure checkout by Stripe (card, Apple Pay, Google Pay)". The order page spinner and the Popular Destinations card lift are turned off for visitors whose device asks for reduced motion.
- **Plan filters:** plan lists filter with dropdown menus for Days and Data, shown even when there is only one choice, (daily plans show per-day amounts, such as "1 GB/day"), IP where a country sells both versions, and Sort. A changed filter gets a darker outline, and "Clear filters" resets them. Below the menus, **Help me choose** opens sliders for trip length and data needed, then shows the plans that cover the whole trip and marks the cheapest as Best match.
- **Plan list extras:** each plan card shows its price per GB under the price (`centsPerGb` in `src/lib/format.ts`; a daily plan counts one day's allowance), and the Sort menu adds "Best value (per GB)" between "Lowest price" (still the default) and "Most data". The shopper's filters, sort, "Show all" and "Help me choose" settings are kept in the page address (for example `/country/jp?sort=value&all=1`), so Back from a plan page brings the same list back, at the same scroll position, and a filtered list can be shared as a link.
- **Country pages:** one combined list of the country's own plans plus the regional and global plans that also work there, with a Coverage menu (All plans, the country's own name for its own plans, Regional Plans, Global Plans, each with a count), shown even when all its plans are of one kind. San Marino and Vatican City have no Coverage menu, because every plan on those pages is an Italy plan. Each card says where it works, and regional and global cards name the other countries.
- **Hong Kong IP and Local IP:** ROAM sells some Asia-Pacific plans in two versions: routed through Hong Kong, or marked "(nonhkip)" with a local IP. In the countries that sell both, plan cards, plan pages, the cart and the Stripe receipt line are labeled, and country and plan pages explain the difference, including what it means for apps in mainland China.
- **Hidden plans:** Global Max (ROAM's "Global (160+ areas)", plans GL16-100MB-365D and GL16-2GB-365D-001) is not sold for now. These are ROAM's only plans with calls and SMS, and ROAM doesn't say where their phone number comes from (its `numberCountry` field is blank). The plans are left out of the catalog (`HIDDEN_REGIONS` in `src/lib/catalog.ts`), so their region and plan pages return "not found", search and the home page skip them, and checkout turns them away with "no longer available". The FAQ says plans are data only; update it if a plan with calls comes back. To bring Global Max back, remove its name from `HIDDEN_REGIONS`.
- **Display names:** a few ROAM names are shown differently: "China mainland" as "China", "Taiwan (China)", "Hong Kong (China)" and "Macao (China)" as "Taiwan", "Hong Kong" and "Macao", "Virgin Islands- British" as "British Virgin Islands", "Reunion" as "Réunion", "Saint Barthelemy" as "St. Barthélemy", "Aland Islands" as "Åland Islands", "Democratic Republic of the Congo" and "Republic of the Congo" as "Congo, D.R." and "Congo, Rep." (on map labels too), and the China regions as "China (Mainland, HK & Macao)", "China, Japan & South Korea" and "Singapore, Malaysia & Thailand", and the Asia regions as "Asia (7 Countries)", "Asia (12 Countries)" and "Asia (20 Countries)" (ROAM's "Asia (7 areas)", "Asia (12 areas)" and "Asia-20"; update the number if ROAM changes a region's list), and the worldwide plans as "Global", "Global Plus" and "Global Max" (ROAM's "Global (120+ areas)", "Global139" and "Global (160+ areas)"; Global Max is hidden for now, see below) (`COUNTRY_NAMES` and `REGION_NAMES` in `src/lib/catalog.ts`). All place names, on pages and map labels, follow one house style (`tidyPlaceName` in `src/lib/place-name.ts`): islands are spelled out ("U.S. Virgin Islands", not "Is.") and Saint or Sint becomes "St." ("St. Lucia", "St. Maarten"). Search ignores periods and accents, and still matches the long forms ("saint lucia", "sint maarten", "reunion"). Region URLs still come from ROAM's names. ROAM's "Netherlands Antilles" (dissolved in 2010) is listed as Bonaire, Curaçao, Saba, St. Eustatius and St. Maarten, each with its own page (`SPLIT_LOCATIONS`; Bonaire, Saba and St. Eustatius use the subdivision codes BQ-BO, BQ-SA and BQ-SE), and `/country/an` redirects to Curaçao. Each island page has a card saying it was part of the former Netherlands Antilles, that ROAM lists the area as one, and which networks regional and global plans use there (built from ROAM's data by `networksByPlanGroup`); St. Maarten's card links to St. Martin for the French side. Plan pages that cover the islands add a note under Networks linking all five. ROAM doesn't list **San Marino** or **Vatican City**, which use Italian mobile networks, so each has its own page (`SERVED_BY` in `src/lib/catalog.ts`) showing the Italy plans, with a note that the eSIM and receipt say Italy. The San Marino note also warns that its own network isn't included, so the phone must stay on an Italian one. The Italy plans themselves are unchanged; the Italy page and Italy plan pages link to both, and search matches "Vatican", "Holy See", SMR and VAT.
- **Coverage maps:** each region page, and each regional and global plan page ("Where it works"), has a zoomable map of covered countries. Hovering (computer) or tapping (phone) a country shows its name and whether it is covered; every covered place is the same green, with no second colour or dots for small places; the legend shows "Covered" and "Not covered". Small places too tiny to see at normal size appear when a visitor zooms in. A detailed version loads only when a visitor zooms in. Region maps come from `/region/<slug>/coverage.svg` and plan maps from `/plan/<code>/coverage.svg`. Each country plan page also has a "Where it works" map of its country (`/plan/<code>/coverage.svg`, `countrySvg`), framed closely on that place with a thin margin of neighbors and sea (small or far-flung islands, such as South Africa's Prince Edward Islands or Portugal's Azores and Madeira, don't widen the frame; tall, narrow countries like Chile and Norway already fill the map's height); country pages themselves show no map. Islands that fall outside the frame get small labeled inset boxes in a corner of the map, drawn in green with their neighbors and hoverable like the main map: Alaska and Hawaii for the United States, the Canary Islands for Spain, the Azores and Madeira for Portugal, Okinawa for Japan and Shetland for the United Kingdom. Each inset is set in the `INSETS` list in `src/lib/coverage-map.ts`; Alaska uses the lighter 1:50m outline to keep the US map small. Twenty country maps also draw state, province, canton and region lines in thin white, slightly fainter than country borders: the United States, Canada, Australia, Mexico, Brazil, Argentina, Germany, Switzerland, Austria, Spain, Italy, France, the United Kingdom (its four nations), Japan, China, India, Malaysia, the United Arab Emirates, South Africa and New Zealand. The lines come from Natural Earth's 1:10m admin-1 data (public domain), merged up to regions for France, Italy and Spain, and are stored in `src/assets/admin1-lines.json` (about 375 KB, loaded only on the server for these maps). To add a country or refresh the data, edit the list in `scripts/build-admin1-lines.sh` and run `bash scripts/build-admin1-lines.sh`. The country maps are drawn from the detailed 1:10m outlines, which load only for these maps. French Guiana, Guadeloupe, Martinique and Réunion are cut from France's outline, and Bonaire, Saba and St. Eustatius from the Netherlands'. The Maldives is too small in the map data to draw, so its plans have no map.
- **Cart:** stored in the browser. Prices are refreshed from the server when the cart opens, plans no longer sold are flagged, and checkout re-prices everything on the server. Damaged saved carts are dropped, not shown.
- **Plan pages on phones:** below the wide-screen layout, a bar fixed to the bottom of the screen shows the plan, its price (in USD) and a Buy now button until the real buy box scrolls into view (`src/components/buy-bar.tsx`). The floating "back to top" button moves up while the bar shows. The plan page and cart totals are labeled "Total (USD)".
- **Checkout:** Stripe Checkout charges the customer the ROAM retail price. Checkout pages expire after 30 minutes, and the ROAM balance needed by checkouts still open is held back, so several shoppers at once can't add up to more than the balance.
- **Checkout consent box:** Stripe Checkout shows a required checkbox: "My phone is unlocked and supports eSIM. I agree to the Terms, including no refunds once the eSIM is installed or activated, and a 20% restocking fee on earlier refunds." Stripe needs a Terms of service URL in the account's public details for this. If Stripe ever refuses the box, checkout continues without it and logs the error (`src/app/api/checkout/route.ts`).
- **Fulfillment:** after payment, the server places the ROAM order and shows the QR code, an "Install on iPhone/Android" link, and the manual SM-DP+ details.
- **Order page extras:** under each QR code, **Save image** downloads one PNG (`esim-<order number>.png`) with the plan, order number, ICCID, QR code, the three install steps, the install guide link, the don't-delete warning and, last and small, the SM-DP+ address and activation code for phones that can't scan it (such as the phone the image is saved on). It is drawn in the browser (`saveInstructions` in `src/app/checkout/success/order-status.tsx`), so nothing is sent to the server. **Email link** opens the buyer's own email app with a draft (no recipient) holding the order page link, the order number and a Find My eSIM reminder. It is a `mailto:` link, so nothing is stored or sent by the store, and it can't attach the image. On a phone, the install button for that phone comes first and full width ("Install on iPhone" or "Install on Android"), with no button for the other kind; on a computer both buttons show side by side and step 1 says to scan with the travel phone. A yellow note warns not to delete the eSIM, since it can be installed only once and installed eSIMs can't be refunded or exchanged (matching the refund policy). On phones the QR code is centered.
- **Find My eSIM:** customers get back to their order page with their order number (`ALL-ORD…`) or their eSIM's ICCID, plus the email they paid with. One field takes either: 18 to 22 digits (spaces and dashes ignored) is an ICCID, which is matched exactly in ROAM's eSIM list to get its order number. The order number and email must both match a live Stripe payment. A collapsible "How to find your ICCID" section covers iPhone, Samsung, Pixel and the saved image. The button stays disabled until the customer ticks a box accepting the Terms and Privacy Policy, and the server rejects lookups without it. Answers take the same time either way, and attempts are rate limited.
- **Refund policy:** no refunds or exchanges once an eSIM has been installed or activated on any device. A customer who asks before that gets a refund minus a 20% restocking fee, by emailing support with their order number; these refunds are made by hand in Stripe. Orders we can't issue, and orders we cancel, are refunded in full automatically with no fee; if ROAM issues only some of the eSIMs in an order, the missing ones are refunded the same way. Both pages say refunds go back to the card or wallet used and take 5 to 10 business days to appear, which matches the order page. The policy appears on the FAQ (`/faq#refunds`, linked as "Refund Policy" in the footer), the Terms (`/terms#refunds`), the cart, Compatibility and Contact pages; keep them in step when it changes. An eSIM installs only once, on one device, and can't be transferred to another phone; one that is removed or deleted can't be recovered, is void, and isn't replaced (FAQ "Can I delete and reinstall the eSIM…" and the Terms' "Your device" section).
- **Help pages:** a phone compatibility checker, an install guide for iPhone and Android (the iPhone steps each show a centered screenshot from iOS, stored as WebP in `public/install-guide/`), an FAQ, a Contact Us page, and Terms and Privacy pages (formerly "Terms of Service" and "Privacy Policy"; the URLs `/terms` and `/privacy` are unchanged). The Privacy page says ROAM receives only plan codes and an order key, never names or emails, that browser storage keeps only the cart and the order page's install checkbox, that the site uses no analytics or ad cookies, and that the only automatic email is Stripe's receipt; update it if any of that changes. Footer links and page names use title case (Install Guide, Find My eSIM, Contact Us, Refund Policy, Terms, Privacy).

## How an order flows

1. `POST /api/checkout` validates the cart against the catalog. It also checks that your ROAM balance covers the wholesale cost. If it doesn't, checkout is refused before any card is charged.
2. The customer pays on Stripe's hosted page.
3. Fulfillment runs from both the Stripe webhook and the success page. It is idempotent:
   - the ROAM order uses `idempotencyKey = stripe-<checkout session id>`, so it is placed once;
   - the ROAM order id is saved on the Stripe PaymentIntent's metadata.
4. If ROAM rejects the order permanently (for example, insufficient balance or a changed price), the customer is **refunded automatically**. Temporary errors (timeouts, 5xx, rate limits) are retried through Stripe's webhook retries.
5. The success page (`/checkout/success?session_id=…`) polls until the eSIM is ready and shows the QR code.

The Stripe session id in the success URL acts as the access token for the QR code, the same way Stripe's own receipt links work.

If an order can't be fulfilled for good (ROAM rejects it, or the order fails after it was placed), the customer is refunded automatically and the order page shows the refund's real status from Stripe. If ROAM issues only some of the eSIMs in an order (`partial_failed`), the customer gets the ones issued and each missing eSIM is refunded at the price paid. Problems that may be temporary, including an invalid or rotated ROAM API key, are retried instead of refunded.

## Setup

```bash
cp .env.example .env.local
npm install
npm run dev
```

| Variable                    | Purpose                                                                                                                                                                         |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ROAM_API_KEY`              | ROAM partner API key. Server-side only.                                                                                                                                         |
| `ROAM_API_BASE_URL`         | Defaults to `https://partner.weroam.xyz/api`.                                                                                                                                   |
| `STRIPE_SECRET_KEY`         | Stripe secret key (`sk_test_…` while testing).                                                                                                                                  |
| `STRIPE_WEBHOOK_SECRET`     | Signing secret for the webhook below.                                                                                                                                           |
| `NEXT_PUBLIC_SITE_URL`      | Public URL, no trailing slash. Used for Stripe redirects, canonical URLs, the sitemap and social previews. Defaults to `https://esim.alltripsconsidered.com`.                   |
| `NEXT_PUBLIC_STORE_NAME`    | Store name shown in the header, as "All Trips Considered" with "eSIM" on a second line. Defaults to "All Trips Considered eSIM".                                                |
| `NEXT_PUBLIC_SITE_NAME`     | Name used in page titles, browser tabs and search results. Defaults to "eSIM by All Trips Considered".                                                                          |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Support address used by the Contact page's email button, failure screens, the FAQ, Terms and Privacy. It is not shown in the footer. Defaults to `esim@alltripsconsidered.com`. |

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
- **Email delivery.** Customers see their QR code on the order confirmation page. Stripe's receipt email does not contain the QR code.

## Deploy to Vercel

1. In Vercel, click **Add New → Project** and import `alvin-lam/atc-esim` from GitHub. Vercel detects Next.js; keep the default build settings.
2. Under **Environment Variables**, add the variables from the table above. `ROAM_API_KEY` is needed during the build too, because pages are prerendered from the catalog.
3. Click **Deploy**. Every push to `main` then redeploys, and other branches get preview URLs.
4. Set `NEXT_PUBLIC_SITE_URL` to the production URL, create the Stripe webhook for that URL, add `STRIPE_WEBHOOK_SECRET`, and redeploy so the new values take effect.

Vercel's free Hobby plan is for non-commercial use, so a live store needs the Pro plan.

## Notes

- The ROAM API sends duplicate `Access-Control-Allow-Origin` headers, which browsers reject. All ROAM calls therefore run on the server, which also keeps the key private.
- The ROAM API allows 8 requests per second. Catalog pages are fetched one at a time with retry on HTTP 429.
- Retail prices come from ROAM's `retailPriceCents` (or `promotionalPriceCents` when set), which is currently 2.5 times the wholesale cost. Wholesale prices never reach the browser.
- During a ROAM outage, pages and API routes share one catalog rebuild and fall back to the last good catalog. With nothing cached, visitors see a friendly "Try again" page.
- Checkout and Find My eSIM are rate limited per server instance, and every response carries basic security headers (`next.config.ts`).
- Copy is written in American spelling. On the FAQ, visitors whose device prefers British English (UK, Ireland, Australia, New Zealand and similar) see British spelling, via `<Spelled>` and the word list in `src/components/spelling.tsx`; add a pair there when new copy uses such a word. Search engines see American spelling, and the Terms and Privacy pages are the same for everyone.
- This project uses Next.js 16. See `AGENTS.md`.

## Icons and SEO

- **Icons:** browser tabs and bookmarks use the All Trips Considered logo (the round travel scene with the plane): `src/app/favicon.ico` (16, 32, 48 px) and `src/app/icon.png` (192 px), with a transparent background. Home screens use the eSIM artwork: `src/app/apple-icon.png` (180 px, filling the square) on iPhone and the web manifest's icons on Android. The header, the link preview and the business logo in search results (Organization structured data) use `public/logo.png`, the same logo at 512 px with a transparent background.
- **Web manifest:** `src/app/manifest.ts` serves `/manifest.webmanifest` (name "eSIM by All Trips Considered", short name "eSIM by ATC" under the home-screen icon, brand-green theme color, opens without the browser toolbar). Its icons are `public/icon-192.png`, `public/icon-512.png` and `public/icon-maskable-512.png`; the maskable one keeps the artwork inside the middle 80% so Android's circle and rounded-square crops don't cut it.
- **Descriptions:** the site-wide default is `SITE_DESCRIPTION` in `src/lib/seo.ts`: "Buy a travel eSIM before you travel. Plans for 160+ countries and territories. Scan the QR code, switch it on when you arrive and get online." The web manifest and any page without its own description use it. The home page adds the live lowest price ("…160+ countries and territories from $0.75. …") and stays under 160 characters, so search results show it whole; its badge and "All … Countries and Territories" link use the live count. Update "160+" there, in `opengraph-image.tsx` and on the destinations page if the country count changes a lot.
- **Titles:** `pageMeta` in `src/lib/seo.ts` adds "· eSIM by All Trips Considered" when the title still fits in 60 characters. The home page title is the site name itself.
- **Catalog pages:** titles, descriptions and structured data (Product, BreadcrumbList) come from `src/lib/seo-content.ts` and use live prices. Hong Kong IP and Local IP plans carry the label in their titles so they aren't duplicates. Plan offers have no `MerchantReturnPolicy`, because none of schema.org's return categories fits the refund policy truthfully.
- **Help and legal pages:** the FAQ's FAQPage structured data is built from the same answers shown on the page, so the refund, refund timing and one-install answers stay in step with what visitors read. The FAQ description mentions installing only once and the restocking fee; the Terms description mentions one-time installation and the restocking fee. The Terms and Privacy pages are titled "Terms" and "Privacy". Each has its own effective date in `src/lib/legal.ts`; change it whenever that page's wording changes.
- **Filter and sort links:** the plan list keeps its filters and sort in the address (`?cov=`, `?days=`, `?sort=` and so on) so a link can be shared. Every page's canonical URL is its clean path, so these variants don't count as separate pages in search.
- **Hidden plans:** Global Max plan and region pages return 404 and are left out of the sitemap, so search engines drop any copies they indexed earlier.
- **Other:** `sitemap.ts` lists every country, region and plan page; `robots.ts` keeps `/api/`, `/cart` and `/checkout/` out of search; the map images (`coverage.svg` under country, region and plan pages) send `X-Robots-Tag: noindex`, so they stay out of image search while the pages that show them are indexed; the home page's eSIM artwork is decorative (empty alt text); `opengraph-image.tsx` draws the link preview (1200 by 630): brand green like the flyers, "eSIM by All Trips Considered" with the logo, the headline with "Skip the roaming bill." in gold, and the eSIM artwork on the right. It uses Inter Bold and SemiBold, subset to Latin characters in `src/assets/fonts/` (SIL Open Font License), because the default font has no bold weight.

## QR codes

Two print-ready QR codes in `marketing/qr/` open https://esim.alltripsconsidered.com. Both have pure black squares, a color image in the middle and the address printed below.

| eSIM artwork                                                                         | Travel logo                                                                                                     |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| <img src="marketing/qr/qr-esim.png" alt="QR code with the eSIM artwork" width="240"> | <img src="marketing/qr/qr-travel-logo.png" alt="QR code with the All Trips Considered travel logo" width="240"> |
| `qr-esim.svg`, `qr-esim.png`                                                         | `qr-travel-logo.svg`, `qr-travel-logo.png`                                                                      |

- **For print, use the SVG.** The squares are vectors, and the address is converted to outlines, so it prints without the Inter font installed. The center image is embedded at 640 px, which stays sharp on a code up to about 8 inches wide. The PNGs are 1800 by 1880 px, for screens and documents.
- **Error correction is H** (the highest level), so the code still scans with the image covering its middle. Both were tested with a decoder.
- **Size:** print the code at least 1 inch (2.5 cm) wide, keep the white border around it, and print it on a light background.
- The files sit outside `public/`, so the site doesn't serve them and search engines don't index them. GitHub still shows them above. The flyers below use them.

## Flyers

Two half-sheet flyers (5.5 by 8.5 inches) in `marketing/flyers/` advertise the store. They are the same apart from the QR code: one uses the travel logo code and one uses the eSIM artwork code, both from `marketing/qr/`.

| Travel logo                                                                                             | eSIM artwork                                                                              |
| ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| <img src="marketing/flyers/flyer-travel-logo.png" alt="Flyer with the travel logo QR code" width="240"> | <img src="marketing/flyers/flyer-esim.png" alt="Flyer with the eSIM QR code" width="240"> |

- **Files:** for each version, `flyer-<name>.pdf` is the print file (send it to a print shop; the QR code stays vector), `flyer-<name>-2up-letter.pdf` puts two copies on one US Letter sheet with a dashed cut line for home printing, and `flyer-both-2up-letter.pdf` puts one of each version on the same sheet. Every PDF has a matching PNG preview.
- **Copy:** "Arrive connected. Skip the roaming bill.", 160+ countries and territories, three steps (buy before you go, install at home, switch it on), "Your main SIM stays on for calls and texts" (the same wording as the plan pages), and a note to check that the phone is unlocked and supports eSIM. There are no prices, so the flyers don't go out of date when prices change. Update "160+" here too if the country count changes a lot.
- **Print:** the files have no bleed, so a home printer leaves its usual white edge. Both QR codes were tested with a decoder at the size printed (about 2.3 inches).
- **Rebuild:** edit `marketing/flyers/source/flyer.html`, then run `node marketing/flyers/source/render.js` from the repo root. It needs Playwright with Chromium, which isn't a dependency of the site.

## Business cards

US business cards in `marketing/business-cards/`, horizontal (3.5 by 2 inches) and vertical (2 by 3.5 inches). Both QR versions share the front; the back has the travel logo QR code or the eSIM QR code from `marketing/qr/`.

| Front                                                                                                       | Back, travel logo                                                                                                                                  | Back, eSIM artwork                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| <img src="marketing/business-cards/card-front.png" alt="Business card front" width="220">                   | <img src="marketing/business-cards/card-travel-logo-back.png" alt="Business card back with the travel logo QR code" width="220">                   | <img src="marketing/business-cards/card-esim-back.png" alt="Business card back with the eSIM QR code" width="220">                   |
| <img src="marketing/business-cards/card-vertical-front.png" alt="Vertical business card front" width="126"> | <img src="marketing/business-cards/card-vertical-travel-logo-back.png" alt="Vertical business card back with the travel logo QR code" width="126"> | <img src="marketing/business-cards/card-vertical-esim-back.png" alt="Vertical business card back with the eSIM QR code" width="126"> |

- **Files:** `card-<name>.pdf` is for a print shop: page 1 is the front and page 2 the back, at 3.75 by 2.25 inches with a 0.125 inch bleed, and text stays at least 0.15 inch inside the trim. `card-<name>-10up-letter.pdf` is for home printing: page 1 has ten fronts and page 2 ten backs on US Letter, in the standard 2 by 5 business card layout (0.75 inch side margins, 0.5 inch top and bottom) with crop marks in the margins. It fits perforated card sheets with that layout, such as Avery 8371, or plain card stock cut along the marks. Print page 2 on the back of page 1; every card on a sheet is the same, so the fronts and backs line up either way the sheet is flipped. The PNGs are previews at 600 pixels per inch.
- **Vertical files:** `card-vertical-<name>.pdf` (2.25 by 3.75 inches with bleed) and `card-vertical-<name>-10up-letter.pdf` follow the same rules. On the Letter sheet each card is turned sideways to fit the same 2 by 5 layout, so the same card sheets work. Print duplex with **flip on long edge** so the tops of the fronts and backs line up.
- **Copy:** front: the logo, "eSIM by All Trips Considered", "Arrive connected. Skip the roaming bill." and the eSIM artwork on brand green. Back: the QR code with the address below it, "Scan to find your plan", 160+ countries and territories, and the support email. Both QR codes were tested with a decoder at the size printed (about 1.55 inches wide).
- **Rebuild:** edit `marketing/business-cards/source/render.js`, then run `node marketing/business-cards/source/render.js` from the repo root. It needs Playwright with Chromium and the Inter font installed.

## File properties

The render scripts write document properties into every flyer and business card file, using `marketing/source/file-props.js`:

- **PDFs:** a title that names the item and its QR version (for example "eSIM by All Trips Considered flyer, eSIM artwork QR code"), author "All Trips Considered", a subject with "Travel eSIMs for 160+ countries and territories" and the site address, and keywords. PDF readers show the title in the window bar.
- **PNGs:** the same title, author and description as text fields, plus the print resolution (288 px per inch for flyers, 600 for cards), so they open at the right physical size.
- The scripts use `pdf-lib`, a development dependency that the site itself doesn't load. Run `npm install` before rebuilding.

## Roadmap

Planned work, not yet built.

- **Help choosing a data amount:** a short guide on plan and country pages that turns typical use (maps and messaging, social media, video calls, streaming) into a rough amount of data per day, so buyers can pick a plan size with confidence.
- **Larger tap targets:** check every button, link and filter control on phones and bring any that are smaller than 44 by 44 px up to that size, as Apple and the WCAG guidelines recommend.
- **Test the paid order page end to end:** run a Stripe test payment against the stand-in ROAM server, so the success page, the QR code, Save image and Email link are checked after a real payment flow without placing a real ROAM order.
- **Test the live webhook:** send a Stripe test event to a preview deployment and confirm that fulfillment runs from the webhook alone, with the success page closed.
- **Legal review of the refund policy:** have the 20% restocking fee and the no-refund-after-install rule reviewed for the places the store sells to.
- **Print files without Type 3 fonts:** Chromium embeds the flyer and business card text as Type 3 fonts, which some print shops reject. Convert the text to outlines, or ask the print shop before ordering.
- **Customer top-ups (if ROAM supports them):** let buyers add data to the eSIM they already have from its order page, so the low-data note can say "Add more data" instead of suggesting a second eSIM.
- **Questions for ROAM:**
  - what error code 2103 means and how the store should handle it;
  - the expected format of the order `idempotencyKey`;
  - coverage for some smaller islands and San Marino, which plan names and maps don't settle;
  - whether the Monthly and USIP products should be sold, and how they work;
  - where the phone number on the Global Max plans (GL16) comes from, before those plans return;
  - whether a partner can add data or days to an existing eSIM by ICCID through the API, and if so, which endpoint and which products qualify. A check found no top-up products in the catalog and no top-up route for this key, so today a buyer who needs more data buys a second plan, which arrives as a new eSIM.

## Claude Code agents

Three on-demand agents live in `.claude/agents/`. They report and recommend; they never change code or place orders.

- `qc.md`, **QC**: checks display, behavior, out-of-date data, accessibility, SEO basics, and whether this README matches the site.
- `bug-hunter.md`, **Bug Hunter**: payment and fulfillment safety, security and privacy, edge cases, and code review.
- `ux-researcher.md`, **UI/UX Researcher**: researches current design practice for travel eSIM stores and returns a ranked design brief.

Ask for one by name, for example "run QC on the region pages" or "run the bug hunter on checkout".
