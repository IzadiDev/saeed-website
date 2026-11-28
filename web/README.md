# Summerskin — storefront (Next.js 16 + React 19 + TypeScript)

```bash
npm install
cp .env.example .env.local      # then fill it in (see below)
npm run dev                     # http://localhost:3000
npm run build && npm start      # production
```

Requires **Node ≥ 26.11** — the shop uses the built-in `node:sqlite` (no native dependencies) under its current class name, `Database`, which Node introduced in 26.11.0 when it renamed `DatabaseSync` (DEP0210). The old name still works but is deprecated; 26.10 and earlier do not export `Database` at all.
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

## Nightly database backup

`npm run backup:db` writes a verified snapshot of `data/shop.db` **plus every admin-uploaded image** to the folder named by `SHOP_BACKUP_DIR` — set it to another disk, an external drive, a NAS mount or a synced cloud folder, never a folder inside `web/`.

The database is copied with `VACUUM INTO`, so the shop keeps serving while the copy is made (`-wal` included, never a half-written file); the snapshot is then reopened and checked (`PRAGMA integrity_check` + every table's row count) before it keeps its name. `data/uploads/` is mirrored beside the snapshots in `uploads/` — only new or changed files, timestamps preserved — because the database stores just their `/media/…` references. Nothing is ever deleted from the mirror, so a restore of an older database still finds images that have since been removed from the shop. Only the newest **14** database snapshots stay.

| Setting (env or `web/.env.local`) | Default | Meaning |
|---|---|---|
| `SHOP_BACKUP_DIR` | `../summerskin-db-backups` | backup location: env, then `.env.local`, then this dev fallback — which is on the **same disk** as the database, so set it to another volume, an external drive, a NAS mount or a synced folder |
| `SHOP_BACKUP_KEEP` | `14` | how many database snapshots to keep (images are mirrored, not versioned) |
| `DATABASE_PATH` | `./data/shop.db` | read the same value the app uses |
| `UPLOAD_DIR` | `./data/uploads` | images to mirror; read the same value the app uses |

If the backup folder turns out to be on the same **physical disk** as `data/` (not merely another drive letter — C: and F: here are two partitions of one NVMe), the run also appends a `WARN backup folder is on the same physical disk as the data — both on disk 0 (…).` line to `backup.log` and stdout. The backup still succeeds; the warning is there so a same-drive copy is never mistaken for off-machine protection. On Windows the disk number comes from `Get-Partition`/`Get-Disk`, elsewhere from the filesystem device id, and the check is skipped silently if it cannot tell.

`npm run drill:backup` exercises the whole thing — snapshot, image mirror, retention, restore with its undo copy, and every refusal — on throwaway copies in the OS temp folder; it never touches the live database, and CI runs it on every push.

Every run appends one line to `backup.log` in the backup folder (`OK shop-20261128-023000.db 208 KiB orders=12 … uploads=37/6 MiB new=2 updated=1 keep=14 dir=…` or `FAILED …`) and exits non-zero on failure — including a failed image copy — so Task Scheduler records it.

**Windows Task Scheduler** — daily at 02:30, run when the computer was off/sleeping (`/SC DAILY` only fires while the user is logged on; create it from an elevated prompt and set *Run whether user is logged on or not* if the server reboots unattended):

```text
schtasks /Create /TN "Summerskin shop.db nightly backup" /SC DAILY /ST 02:30 /F ^
  /TR "\"C:\Program Files\nodejs\node.exe\" \"<project>\web\scripts\backup-db.mjs\""
```

macOS/Linux: `30 2 * * * cd /srv/summerskin/web && /usr/bin/node scripts/backup-db.mjs >> ../summerskin-db-backups/cron.log 2>&1` in `crontab -e`.

### Restore

Stop the app first (a running Node process keeps the old file handle), then:

```bash
cd web
npm run restore:db -- --latest --yes --uploads
# or a specific file:
npm run restore:db -- /path/to/backups/shop-20261128-023000.db --yes --uploads
npm start
```

The script verifies the snapshot, renames the current `shop.db` + `shop.db-wal` + `shop.db-shm` to `shop.before-restore-<stamp>.db…` (your undo copy, with its WAL intact), copies the snapshot into place and verifies the result. `--uploads` then handles the images the same way: the current `data/uploads` is renamed to `data/uploads.before-restore-<stamp>/` and the mirrored images are copied into a fresh folder, so nothing in the live folder is overwritten in place. If the backup's `uploads/` mirror is empty or missing — a snapshot taken before the shop had any images — `--uploads` refuses *before touching anything* (`refused: … holds no images, so restoring it would replace … with nothing`), because copying it back would leave the database pointing at media that no longer exists; rerun without `--uploads` to restore the database alone. Then check the admin panel (a recent order, the product list, a product photo). Undo: stop the app, then rename `shop.before-restore-<stamp>.db → shop.db`, `.db-wal → shop.db-wal`, `.db-shm → shop.db-shm`, delete the restored `data/uploads` and rename `data/uploads.before-restore-<stamp> → data/uploads`.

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
- [ ] nightly backup task installed (see *Nightly database backup*), its `backup.log` shows `OK`, and `SHOP_BACKUP_DIR` is on a different volume/disk from `data/`
- [ ] an uptime monitor watches `/api/health` (200 = server up and the database readable, 503 = database unreadable) and `/` itself
- [ ] nginx passes `X-Real-IP` (see above); only one app process
