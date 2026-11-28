# Summerskin — storefront (Next.js 16 + React 19 + TypeScript)

```bash
npm install
cp .env.example .env.local      # then fill it in (see below)
npm run dev                     # http://localhost:3000
npm run build && npm start      # production
```

Requires **Node ≥ 22.13** (uses the built-in `node:sqlite`, no native dependencies).
Data lives in `data/shop.db` (+ uploads in `data/uploads/`) — back this folder up.

## What's inside

| Area | Where |
|---|---|
| Storefront (hero, lab, shop, packs, blog teaser, FAQ) | `src/app/(shop)/page.tsx`, `src/components/*` |
| Product pages `/product/[id]` (+ Product & Breadcrumb JSON-LD) | `src/app/(shop)/product/[id]` |
| Blog `/blog`, `/blog/[slug]` (+ BlogPosting JSON-LD) | `src/app/(shop)/blog`, `src/lib/blog.ts` |
| Checkout → gateway → `/order/[id]` | `src/components/Checkout.tsx`, `src/app/api/checkout`, `src/app/api/payment/[provider]/callback` |
| Customer accounts `/account` (register, login, SMS phone verification, password reset, order tracking) | `src/app/(shop)/account`, `src/lib/customers.ts` |
| Admin panel (secret URL) | `src/app/admin-gate`, `src/lib/admin` |
| Database (orders, events, products, packs, posts, customers, OTPs) | `src/lib/db.ts` |

## Payments

Enter the gateway keys and tick the active ones in **Admin → اتصالات** (stored in the settings table, masked in the panel). `PAYMENT_PROVIDERS` / the `*_API_KEY`-style env vars are only the fallback used when nothing is saved in the panel — e.g. for the first deploy: `PAYMENT_PROVIDERS=zarinpal,torobpay,snapppay`.

| Gateway | Type | Status |
|---|---|---|
| **ZarinPal** (`src/lib/payments/zarinpal.ts`) | Card (Shetab) | Built on the official public v4 API. Test with `ZARINPAL_SANDBOX=true`. |
| **Snapp Pay** (`bnpl.ts` + profile in `index.ts`) | Installments | Built on the publicly described flow. **Check against the official doc** in portal.snapppay.ir (→ توسعه فنی). Register your server IP there (max 3). |
| **Torob Pay** (same client, own profile) | Installments | Same API family. Base URL + credentials come from Torob Pay support. **Check against their doc.** |
| `mock` | Fake | Local testing only; disabled in production unless `ALLOW_MOCK_PAYMENTS=true`. **Remove it from `PAYMENT_PROVIDERS` in production.** |

Every payment is confirmed server-side (verify, then settle) before an order is marked paid. Prices are always recomputed on the server.

## Torob (price comparison) — official spec

Give Torob support these two URLs (also shown in Admin → اتصالات):

- Product API v3: `{SITE_URL}/torob_api/v3/products`
- Order tracking: `{SITE_URL}/api/torob/v1/orders` (enable with `TOROB_ORDER_TRACKING_ENABLED=true` once agreed)

Requests are verified with Torob's Ed25519 key. Torob clicks (`?torob_clid=`) are stored for 7 days and attached to orders.
With `TOROB_WEBHOOK_TOKEN` set, saving a product in the admin tells Torob to re-crawl it.

## Snapp Shop / Snapp Market

They have no public API for independent shops. Download `/feeds/marketplace.csv` (Admin → اتصالات) and upload it in their seller panels. Fill in the **barcode** column for Snapp Market.

## SMS (verification codes, order updates, alerts)

Everything is configured in **Admin → پیامک**: pick the panel (کاوه‌نگار, SMS.ir, ملی پیامک, فراز اس‌ام‌اس/IPPanel, قاصدک, or test mode), paste the API key and line number, and edit each message (variables like `{name}` `{order}` `{code}`), choosing **قالب/پترن** (template approved in the panel — required for verification codes) or **متن آزاد** (free text from your line). Each message has a test-send button and every SMS is logged with the panel's reply.
The request formats follow each panel's public docs — confirm with one real test send per message.
Old `SMS_PROVIDER` / `KAVENEGAR_*` / `SMSIR_*` env values are still read until the admin page is saved once.

## SEO

- **Same URLs as raazemoo.ir**: products use the old Persian slugs (`/product/شامپو-موی-سر-حاوی-روغن-مورینگا`), main categories keep `/category/ریزش-مو` etc., and every other old URL (bundles, sub-categories, discontinued products, `/راز-مو`) 308-redirects to the closest new page. All 57 URLs from the old sitemap were verified.
- Product, category, blog and info pages are server-rendered with title/description/canonical, plus JSON-LD: OnlineStore, WebSite, Product (price, stock, **AggregateRating** from approved reviews), BreadcrumbList, CollectionPage/ItemList, BlogPosting, FAQPage.
- `sitemap.xml` (products with images, categories, blog, pages) and `robots.txt` are generated live.
- **Reviews**: only customers with a delivered order can review; admin approves before publishing (Admin → نظرات). Never publish fake reviews — Google penalises it.
- **Admin → سئو**: audit (what each product is missing), category H1/intro/meta, redirects (+ bulk import, hit counts), info pages. Product editor has slug + meta fields with a live Google preview; renaming a slug auto-creates a redirect.
- Set `GOOGLE_SITE_VERIFICATION`, then submit `/sitemap.xml` in Google Search Console.

## Admin panel

The panel exists **only** at `https://your-site/<ADMIN_PATH>`. A direct request to `/admin-gate` returns 404, and so does `/admin`.

```bash
# random path + session secret
node -e "console.log(require('crypto').randomBytes(18).toString('base64url'))"
# password hash
node -e "const c=require('crypto'),s=c.randomBytes(16);console.log('scrypt:'+s.toString('base64')+':'+c.scryptSync(process.argv[1],s,64).toString('base64'))" 'YOUR-PASSWORD'
```

Set `ADMIN_PATH`, `ADMIN_SESSION_SECRET` and `ADMIN_PASSWORD_HASH`. Also set `ORDER_SECRET`, `CUSTOMER_SECRET` and `MOCK_PAY_SECRET` to long random values.
The path never appears in `robots.txt`, and admin pages send `noindex` and `no-referrer`.

Sections:
- **Dashboard:** sales, setup checklist
- **Live monitor:** live order events, gateway health, abandoned payments, sound and desktop alerts
- **Orders:** status workflow new → processing → shipped (tracking code) → delivered / returned, with timeline and SMS notice; cancellations are reported to Torob
- **Customers**
- **Products:** sales status active / out of stock / coming soon / draft; photo upload
- **Packs (bundles):** pick products, set the price, see the saving
- **Blog:** Markdown editor with preview
- **Integrations:** status of each integration and the URLs to give each provider

## Deploying behind nginx (required for rate limits)

Login, coupon, "notify me" and checkout limits are per visitor IP. Put the app behind nginx (or another reverse proxy) and pass the real IP:

```nginx
location / {
  proxy_pass http://127.0.0.1:3000;
  proxy_set_header Host $host;
  proxy_set_header X-Real-IP $remote_addr;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  proxy_set_header X-Forwarded-Proto $scheme;
}
```

Run a **single** Node process (checkout reservations use an in-process lock; see `src/lib/lock.ts`).

## Production checklist

- [ ] `SITE_URL` is your real https domain (a production build fails while it is local/missing, because canonicals, JSON-LD, sitemap and robots refuse a non-public origin; `ALLOW_LOCAL_SITE_URL=1` is the local smoke-test opt-out)
- [ ] `PAYMENT_PROVIDERS` no longer contains `mock`
- [ ] All `*_SECRET` values set; admin path, password and hash generated
- [ ] SMS provider and templates configured
- [ ] Gateway credentials set and gateway flows compared with each official document; one real low-value test payment each
- [ ] Torob URLs registered; webhook token set
- [ ] `data/` folder is backed up
- [ ] nginx passes `X-Real-IP` (see above); only one app process
