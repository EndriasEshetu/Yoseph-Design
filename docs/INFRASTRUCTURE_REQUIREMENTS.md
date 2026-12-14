# Infrastructure Requirements — Yoseph Design

**Assessment Date:** December 10, 2026  
**Scope:** Environment configuration, hosting prerequisites, domain/DNS architecture, resource estimates, and operational maintenance requirements derived from the codebase.

> [!NOTE]
> Requirements explicitly observed in source files are marked **Verified (Code)**. Runtime scaling, memory under concurrency, and network latency figures are marked **Estimate / Requires Runtime Testing**.

---

## 1. Environment Variables and Configuration

No secret values are displayed in this document. Variable presence in `server/.env` and `server/.env.example` was inspected by key name only.

### 1.1 Complete Environment Variable Inventory

| Variable | Application | Classification | Purpose | Required in Production | Currently in `server/.env` / `.env.example` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `VITE_API_URL` | Storefront (`client`), Admin (`admin`), Share Fn (`client/api/share.ts`) | Public Frontend Config | Base URL of Express API (`client/src/config.ts`, `admin/src/config.ts`); defaults to `http://localhost:4000` if unset | **Yes** | N/A (build-time / Vercel env) |
| `VITE_SITE_URL` | Storefront (`client`) | Public Frontend Config | Canonical base URL for share links & OG tags (`client/src/config.ts`); falls back to `window.location.origin` | Recommended | N/A (build-time) |
| `API_URL` | Storefront Share Fn (`client/api/share.ts`) | Deployment / Serverless Config | Runtime fallback for `VITE_API_URL` inside Vercel serverless `/api/share` | Conditional (if `VITE_API_URL` not exposed to serverless runtime) | N/A |
| `VITE_STORE_URL` | Admin (`admin`) | Public Frontend Config | Target for "View Website" link (`admin/src/config.ts`); defaults to `https://yosephdesign.vercel.app` in `PROD` | **Yes** (when using custom domain) | N/A (build-time) |
| `PORT` | Backend (`server`) | Backend / Deployment Config | HTTP listening port (`server/src/index.ts:50`); defaults to `4000` | Optional (set by PaaS like Render) | Not present |
| `CLIENT_URL` | Backend (`server`) | Backend Config | Storefront origin used in Resend announcement email links (`server/src/index.ts:295`); defaults to `http://localhost:3000` | **Yes** | Not present |
| `MONGODB_URI` | Backend (`server`) | Database Credentials | MongoDB Atlas SRV or standard connection URI (`server/src/db.ts:4`, `seed.ts:9`) | **Yes** (server exits if missing) | Yes / Yes |
| `CLOUDINARY_CLOUD_NAME` | Backend (`server`) | Cloudinary Credentials | Cloudinary account cloud name (`server/src/index.ts:57`) | **Yes** (for media uploads) | Yes / Yes |
| `CLOUDINARY_API_KEY` | Backend (`server`) | Cloudinary Credentials | Cloudinary API key (`server/src/index.ts:58`) | **Yes** (for media uploads) | Yes / Yes |
| `CLOUDINARY_API_SECRET` | Backend (`server`) | Cloudinary Credentials | Cloudinary API secret (`server/src/index.ts:59`) | **Yes** (for media uploads) | Yes / Yes |
| `TOKEN_SECRET` | Backend (`server`) | Authentication Secrets | HMAC key for `createAdminToken` (`server/src/index.ts:143`); falls back to hardcoded string | **Yes** (critical for security) | Not present |
| `CLIENT_TOKEN_SECRET` | Backend (`server`) | Authentication Secrets | HMAC key for signing/verifying 30-day client tokens (`server/src/index.ts:145`); falls back to hardcoded string | **Yes** (critical for security) | Not present |
| `RESEND_API_KEY` | Backend (`server`) | Email Configuration | Resend API key for product announcement emails (`server/src/index.ts:281`); skipped if unset | Optional (Yes if announcements wanted) | Yes / No |
| `RESEND_FROM` | Backend (`server`) | Email Configuration | Verified sender address (`server/src/index.ts:283`); defaults to `Yoseph Design <onboarding@resend.dev>` | **Yes** (for production delivery) | Yes / No |
| `ABSTRACTAPI_EMAIL_KEY` | Backend (`server`) | Third-Party API Credentials | AbstractAPI Email Reputation key (`server/src/index.ts:999`); check skipped if unset | Optional | Yes / Yes |

### 1.2 Hardcoded URLs, Origins, Localhost References & Provider Config

| File & Line | Hardcoded Value | Impact on Custom Domain / Non-Vercel Deployment |
| :--- | :--- | :--- |
| `admin/src/config.ts:6` | `https://yosephdesign.vercel.app` (in `PROD`) & `http://localhost:3000` | Admin "View Website" button points to `vercel.app` unless `VITE_STORE_URL` is set at build time. |
| `client/api/share.ts:108` | `"yosephdesign.vercel.app"` fallback host | Used only if `x-forwarded-host` and `host` headers are both missing. |
| `client/api/share.ts:226` | `"http://localhost"` | Internal `new URL()` parse base only (no network impact). |
| `client/src/config.ts:4`, `admin/src/config.ts:3` | `"http://localhost:4000"` | Production builds fail to reach API if `VITE_API_URL` is omitted during `npm run build`. |
| `server/src/index.ts:295` | `"http://localhost:3000"` (`CLIENT_URL` fallback) | Newsletter product announcement emails send broken `localhost:3000` links unless `CLIENT_URL` is set. |
| `server/src/index.ts:52` | `cors({ origin: true })` | Hardcoded to reflect any origin; needs explicit custom-domain allowlist before production hardening. |
| `server/src/index.ts:140-145` | `admin@example.com`, `admin123`, fallback secrets | Hardcoded defaults must be overridden via env vars and DB password rotation. |
| `server/src/index.ts:283` | `Yoseph Design <onboarding@resend.dev>` | Resend sandbox sender; cannot reliably deliver to arbitrary subscribers without verified custom domain. |
| `client/src/context/CartContext.tsx:69` | `http://127.0.0.1:7820/ingest/2ac2eff3-ff6b-4709-856e-6f4cc9b8f30c` | Leftover debug telemetry firing on every `useCart()` hook call in production browsers. |
| `client/vercel.json`, `admin/vercel.json` | Vercel routing / serverless `/api/share` | If moved off Vercel, `client/api/share.ts` (crawler OG tags) will not execute on static-only hosts without an equivalent Edge/Node proxy. |
| `client/src/components/Hero.tsx`, `data/products.ts`, `data/studioModels.ts`, `client/api/share.ts` | `https://storage.googleapis.com/dala-prod-public-storage/...` | Seed/hero images depend on an external Google Cloud Storage bucket outside the repo. |
| `client/src/components/StudioModelDetail.tsx:23` | `https://docs.google.com/gview?url=...` | Remote PDF preview relies on Google Docs Viewer availability and public PDF URLs. |
| `client/index.html:7-9` | `fonts.googleapis.com` / `fonts.gstatic.com` | Loads `Playfair Display` from Google Fonts CDN. |
| `client/src/pages/*`, `Footer.tsx`, `Header.tsx` | `yosephdesign@gmail.com` (`mail.google.com` compose link), `+251 947 263 021` | Contact links point to Gmail web compose rather than a custom domain address or `mailto:`. |
| `render.yaml` | `yoseph-design-storefront`, `yoseph-design-admin` | Blueprint only lists static frontends, missing the Express backend service. |

---

## 2. Production and Hosting Requirements

### 2.1 Frontend Requirements (`client/` and `admin/`)

| Requirement | Storefront (`client/`) | Admin Dashboard (`admin/`) | Evidence / Verification |
| :--- | :--- | :--- | :--- |
| **Install Command** | `npm ci` (at monorepo root) | `npm ci` (at monorepo root) | Verified (`render.yaml`, npm workspaces `package-lock.json`) |
| **Build Command** | `npm run build -w client` (`tsc -b && vite build`) | `npm run build -w admin` (`tsc -b && vite build`) | Verified (`package.json`, `client/package.json`, `admin/package.json`) |
| **Output Directory** | `client/dist` (3.71 MB measured) | `admin/dist` (928 KB measured) | Verified (measured on disk) |
| **Build Node.js Version** | Node.js 20 LTS or 22 LTS (local: `v22.15.0`) | Node.js 20 LTS or 22 LTS (local: `v22.15.0`) | Verified (`@types/node: ^22.0.0`, Vite 5 / Tailwind v4) |
| **Static Hosting Compatibility** | **Yes** for SPA; **No** for `/api/share` crawler OG preview unless serverless/proxy exists | **Yes** (pure static SPA) | Verified (`client/api/share.ts`, `client/vercel.json`, `admin/vercel.json`) |
| **SPA Routing Requirement** | All non-`/api/*` routes must rewrite to `/index.html` with HTTP 200 | All non-`/api/*` routes must rewrite to `/index.html` with HTTP 200 | Verified (`App.tsx` uses `BrowserRouter`) |
| **Build-Time Env Vars** | `VITE_API_URL`, `VITE_SITE_URL` (baked into bundle by Vite) | `VITE_API_URL`, `VITE_STORE_URL` (baked into bundle by Vite) | Verified (`config.ts` uses `import.meta.env`) |
| **Custom Domain Requirements** | HTTPS TLS certificate; DNS A/CNAME; `VITE_SITE_URL` + CORS + `CLIENT_URL` updated | HTTPS TLS certificate; DNS A/CNAME; `VITE_STORE_URL` + CORS updated | Verified |

### 2.2 Backend Requirements (`server/`)

| Requirement | Specification | Verification Status |
| :--- | :--- | :--- |
| **Node.js Runtime Version** | Node.js `v20+` / `v22` (`v22.15.0` locally); native `fetch` & `crypto.scryptSync` & ESM `"type": "module"` used | **Verified (Code)** |
| **Installation & Build** | `npm ci` at root, `npm run build -w server` (`tsc` -> `server/dist/`) | **Verified (Code)** |
| **Production Start Command** | `npm run start -w server` (`node dist/index.js`) from `server/` (or `node server/dist/index.js` with cwd `server/` so `dotenv/config` reads `server/.env`) | **Verified (Code)** |
| **Persistent Process Requirement** | **Mandatory long-lived single Node.js process.** Admin auth relies on in-memory `_cachedToken` (`server/src/index.ts:168`); serverless/multi-worker or frequent restarts log out the admin | **Verified (Code)** |
| **Port Configuration** | Reads `process.env.PORT ?? 4000`, binds on all interfaces via `app.listen(PORT)` | **Verified (Code)** |
| **Reverse Proxy Requirements** | Needs Nginx/Caddy/PaaS reverse proxy for HTTPS (port 443 -> `PORT`), `client_max_body_size` >= `100m` (for 3D model uploads), and proxy timeouts >= 60–120s for large Cloudinary streams | **Verified (Code limit 100 MB) + Operational Requirement** |
| **Filesystem Requirements** | Stateless/ephemeral disk is sufficient at runtime because Multer uses `memoryStorage()` and writes nothing to disk | **Verified (Code)** |
| **Background Process Requirements** | None external (no Redis/BullMQ/cron); product notification batching runs in-process | **Verified (Code)** |
| **Outbound Network Connectivity** | Outbound TCP `27017` + DNS SRV (`_mongodb._tcp`) to MongoDB Atlas; outbound HTTPS `443` to `api.cloudinary.com`, `api.resend.com`, `emailreputation.abstractapi.com`; outbound DNS `53` UDP/TCP for `dns.resolveMx()` | **Verified (Code)** |

### 2.3 Database & Storage Requirements

- **Database (MongoDB):** Compatible with MongoDB 6.x–8.x (Mongoose `9.3.3` / `mongodb` driver `7.1.1`). Requires TLS outbound access from backend host, `MONGODB_URI` configured, and MongoDB Atlas Network Access (IP allowlist matching backend egress IPs, or `0.0.0.0/0` if PaaS has dynamic egress IPs). Automated backups/snapshots are **not** built into code and must be configured at the database provider or OS cron level.
- **Storage (Cloudinary):** Required for `POST /api/upload`, `POST /api/upload-pdf`, and `POST /api/upload-model-file/:format` unless refactored. Public HTTPS delivery from `res.cloudinary.com` is assumed by both frontend apps.

---

## 3. Domain and DNS Requirements

### 3.1 Custom Domain Transition Considerations
- **Current URLs:** `https://yosephdesign.vercel.app` (storefront), `https://yoseph-design-admin.vercel.app` (admin), Render URL (API).
- **CORS Restrictions:** Currently `cors({ origin: true })` (`server/src/index.ts:52`) allows any origin. When restricted for production, it must explicitly allow the custom storefront origin (both apex and `www`), the custom admin origin, and local dev origins if needed.
- **Authentication & Cookies:** No HTTP cookies are used (`localStorage` + `Authorization: Bearer` headers). Therefore, cookie `Domain`, `SameSite`, and cross-subdomain cookie sharing issues do **not** apply unless auth is later refactored to `HttpOnly` cookies.
- **Email Domain Requirements:** Currently `RESEND_FROM` falls back to `onboarding@resend.dev`. Sending from e.g. `noreply@example.com.et` via Resend requires adding DNS verification records (DKIM TXT + SPF MX/TXT) provided by Resend.
- **SSL/HTTPS Requirements:** Mandatory across all three endpoints:
  - Mixed-content blocks prevent HTTPS frontends from calling an HTTP API.
  - `navigator.share` and `navigator.clipboard` in `client/src/lib/productShare.ts` require a secure HTTPS context.
  - Let's Encrypt / platform-managed TLS certificates must cover root domain, `www`, `admin`, and `api` subdomains.

### 3.2 Technical Purpose of Required DNS Records

| Record Type | Technical Purpose |
| :--- | :--- |
| **A** | Maps a domain or subdomain (e.g., apex `example.com.et` or `api.example.com.et`) directly to an IPv4 address (e.g., a VPS or reverse proxy IP). |
| **CNAME** | Creates an alias from a subdomain (e.g., `www`, `admin`, or `api`) to another hostname (e.g., `cname.vercel-dns.com` or `your-app.onrender.com`). Cannot typically be placed on the zone apex (`@`). |
| **MX** | Specifies the mail servers responsible for receiving email for your domain (required for business email and used by external spam filters and `dns.resolveMx`). |
| **TXT** | Holds arbitrary text strings used for domain ownership verification (Vercel, Render, Google Workspace, Resend) and email authentication policies. |
| **SPF** | A TXT record (`v=spf1 ...`) listing authorized IP addresses/services (e.g., Google Workspace, Zoho, Resend) permitted to send email on behalf of the domain. |
| **DKIM** | A cryptographic TXT/CNAME record publishing the public key used by receiving mail servers to verify that outgoing emails were signed by an authorized sender (e.g., Resend or mail provider) and not altered. |
| **DMARC** | A TXT record at `_dmarc.<domain>` instructing receiving servers how to handle emails that fail SPF/DKIM (`p=none`, `quarantine`, or `reject`) and where to send reports. |

### 3.3 Illustrative Sample DNS Structure (`.com.et`)

> [!IMPORTANT]
> The domain `example.com.et` below is strictly illustrative. Actual record targets depend on the chosen hosting and email providers.

| Host / Name | Type | Illustrative Value / Target | Purpose |
| :--- | :--- | :--- | :--- |
| `@` | `A` or `ALIAS` | `<Frontend_Edge_IP>` (e.g., Vercel Anycast IP `76.76.21.21` or VPS IP) | Apex domain redirect/serve |
| `www` | `CNAME` (or `A`) | `<storefront-host-target>` (e.g., `cname.vercel-dns.com.` or VPS IP) | Storefront (`https://www.example.com.et`) |
| `admin` | `CNAME` (or `A`) | `<admin-host-target>` (e.g., `cname.vercel-dns.com.` or VPS IP) | Admin dashboard (`https://admin.example.com.et`) |
| `api` | `CNAME` (or `A`) | `<backend-host-target>` (e.g., `yoseph-api.onrender.com.` or VPS IP) | Express API (`https://api.example.com.et`) |
| `@` | `MX` | `10 <mail-provider-mx1>` / `20 <mail-provider-mx2>` | Inbound business email routing |
| `@` | `TXT` | `v=spf1 include:<mail-provider> ~all` | Authorize business mail sender |
| `send` (or provider subdomain) | `MX` / `TXT` | `<Resend SPF/DKIM records>` | Authorize Resend transactional emails without polluting root SPF |
| `<selector>._domainkey` | `TXT` / `CNAME` | `v=DKIM1; k=rsa; p=<public_key>` | Cryptographic email signing |
| `_dmarc` | `TXT` | `v=DMARC1; p=quarantine; rua=mailto:dmarc@example.com.et` | DMARC enforcement & reporting |

---

## 4. Performance and Resource Analysis

### 4.1 Measured Footprint vs. Runtime Estimates

| Metric | Measured Value (Observed) | Runtime Estimate / Assessment |
| :--- | :--- | :--- |
| **Built Storefront (`client/dist`)** | **1,034,096 bytes** total (**1.03 MB / 0.99 MiB**), including the 180,524-byte portrait WebP; unused video and sample PDF are not shipped | **Lower cold-load weight**; product/studio images are delivered externally and use Cloudinary transforms when hosted there. |
| **Built Admin (`admin/dist`)** | **928 KB** total | Minimal static transfer. |
| **Built Backend (`server/dist`)** | **57.6 KB** compiled JS (`node_modules` ~200–350 MB on disk) | Light application footprint. |
| **Backend Idle RAM** | Not measured at runtime | **Estimated 80–150 MB** RSS for Node.js + Express + Mongoose idle. |
| **Backend Peak RAM (Uploads)** | **Verified limit:** `100 MB` per file in `multer.memoryStorage()` (`server/src/index.ts:106`) | **High spike risk:** 1 concurrent 100 MB 3D upload buffers ~100–200 MB in V8/Buffer RAM while streaming to Cloudinary; 3–4 concurrent uploads could exhaust a 512 MB instance (e.g., Render Free/Starter) and crash the process (OOM). |
| **Database Connections** | Mongoose default `maxPoolSize` is 100 (driver default) | **Estimated 5–10 active connections** at low traffic; exceeds shared hosting caps (e.g., Yegara's 20 DB connection cap) if unconfigured under load. |
| **Frontend Build RAM** | Not measured | **Estimated 512 MB–1.5 GB** peak during `tsc -b && vite build` (especially Tailwind v4 + `vite-plugin-checker` running TypeScript in parallel). Building on a 512 MB VPS without swap commonly triggers OOM. |
| **Dashboard Stats Query** | Loads **all** `Order` documents (`Order.find()`) into Node.js RAM (`server/src/store.ts:302`) | **Scales linearly `O(N)` with order history**; fast for hundreds of orders, degrades RAM/CPU at tens of thousands of orders. |
| **Background Processing** | Batches of 25 parallel Resend API calls (`Promise.allSettled`) | Negligible CPU, bound by Resend API latency & rate limits. |

> [!CAUTION]
> **Traffic Disclaimer:** Actual concurrent user counts, monthly bandwidth, and database IOPS depend entirely on business traffic and marketing volume; no traffic figures are assumed or invented here.

### 4.2 Hypothetical VPS Configuration Comparison (If Self-Hosting Backend + Optional Frontends)

| Dimension | 2 GB RAM VPS (1–2 vCPU) | 4 GB RAM VPS (2 vCPU) | 8 GB RAM VPS (4 vCPU) |
| :--- | :--- | :--- | :--- |
| **Workload Fit (Estimate)** | Sufficient for Node.js API + Nginx serving static `dist/` when DB is external (MongoDB Atlas) and media is on Cloudinary. | Comfortable for API + Nginx + local `mongod` (small catalog/orders) + in-place Vite builds (with swap). | Overprovisioned for current traffic; suitable for high concurrency, multiple large 100 MB uploads simultaneously, or local DB + staging environments. |
| **100 MB 3D Upload Headroom** | Tight if OS + Nginx + Node + 2 concurrent 100 MB uploads overlap (~500 MB–1 GB free); requires swap & Nginx buffering limits. | Safe for multiple concurrent 100 MB uploads + Node runtime. | High headroom for concurrent large uploads and heavy aggregation. |
| **Frontend Build (`vite build`)** | Risk of OOM if building `client` + `admin` concurrently without a 2 GB swap file. | Builds `client`, `admin`, and `server` reliably. | Fast parallel builds with zero swap pressure. |
| **Local MongoDB Hosting** | Not recommended alongside 100 MB upload buffers. | Viable for small-to-medium datasets with WiredTiger cache capped (e.g., `--wiredTigerCacheSizeGB 1`). | Comfortable for dedicated WiredTiger cache alongside Node API. |

---

## 5. Deployment and Maintenance Requirements

### 5.1 Mandatory Technical Requirements
1. **Production Builds:** Run `npm ci`, `npm run build -w client`, `npm run build -w admin`, `npm run build -w server` with production `VITE_*` variables injected at frontend build time.
2. **Environment Configuration:** Populate all required secrets (`MONGODB_URI`, `TOKEN_SECRET`, `CLIENT_TOKEN_SECRET`, `CLOUDINARY_*`, `RESEND_API_KEY`, `RESEND_FROM`, `CLIENT_URL`, `PORT`) outside version control.
3. **DNS & SSL/TLS:** Configure DNS records for apex/storefront, admin, and API subdomains; provision and auto-renew TLS certificates (e.g., platform-managed or Certbot/Let's Encrypt).
4. **Reverse Proxy & Upload Limits:** Configure reverse proxy (if self-hosted) with `>=100 MB` body limit and timeouts matching large 3D model transfers.
5. **Process Management:** Keep the backend running continuously via PaaS supervisor or VPS process manager (`systemd` or `pm2` in **single-instance** mode until `_cachedToken` is replaced).
6. **Database Backup & Security:** Enable MongoDB Atlas automated backups or scheduled `mongodump` to off-server storage; rotate default `admin@example.com` / `admin123` immediately on first boot; restrict DB network access.
7. **File Storage Backup:** Maintain periodic backups or source archives of 3D model files and Cloudinary assets (Cloudinary Free plan includes auto-backup revisions within the 25-credit pool, but external archival is recommended for large `.rvt`/`.fbx` assets).

### 5.2 Optional Operational Improvements
1. **CI/CD & GitHub Integration:** GitHub Actions workflow running `tsc`, `npm audit`, and automated deploys on `main` push.
2. **Monitoring & Uptime Checks:** External HTTP health probe (note: `server` currently lacks a dedicated `/health` endpoint—`GET /api/products` or adding `/health` can be used).
3. **Structured Logging & Error Tracking:** Replace `console.error` with Pino/Winston + Sentry for frontend and backend exception tracking.
4. **Rollback & Migration Procedures:** Tag releases in GitHub; retain previous `dist/` build artifacts or PaaS deployment snapshots; create idempotent migration scripts before altering Mongoose schemas (since Mongoose has no automatic SQL-style migration history).
5. **OS & Dependency Patching:** Unattended security upgrades on VPS (`unattended-upgrades`), periodic `npm audit` remediation, and Node.js LTS minor updates.
