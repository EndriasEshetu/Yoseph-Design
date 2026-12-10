# Provider Compatibility & Cost Research — Yoseph Design

**Assessment Date:** December 10, 2026  
**Objective:** Factual, non-prescriptive compatibility assessment of Yoseph Design's technical requirements against 8 hosting categories, local Ethiopian providers (Ethio Telecom, Yegara Host), and international cloud/SaaS providers.

> [!IMPORTANT]
> **Neutrality & Verification Notice:** This document does **not** recommend or select a hosting provider, package, or budget. Capabilities not confirmed in official provider documentation are marked **"Not verified"**, and unpublished/quote-based prices are marked **"Quotation required"**.

---

## 1. Hosting Category Compatibility Matrix

| Hosting Category | Storefront (`client/`) | Admin (`admin/`) | Backend API (`server/`) | Database (`MongoDB`) | Media (`Cloudinary`) | Key Limitations & Required Changes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Traditional Shared Linux Hosting** (e.g., cPanel/DirectAdmin/Plesk PHP-only) | **Partial** (SPA works with `.htaccess` rewrite; `/api/share` **fails**) | **Compatible** (with `.htaccess` SPA rewrite) | **Incompatible** (no persistent Node.js runtime) | **Incompatible** (MySQL only; no MongoDB daemon) | N/A (external) | Cannot run `server/` (`Express` + `Node 22`). Social link-preview `/api/share` requires Node/serverless routing. |
| **2. Node.js Shared Hosting** (e.g., cPanel Node.js Selector) | **Partial** (SPA works; `/api/share` needs custom Express integration) | **Compatible** | **Conditional / Limited** | **Incompatible locally** (must connect externally to MongoDB Atlas) | N/A (external) | Subject to shared process caps, Passenger/proxy timeouts, low RAM (risk of OOM on 100 MB `multer.memoryStorage()` uploads), and DB connection limits. |
| **3. Virtual Private Servers (VPS)** (e.g., Yegara Cloud VPS, DigitalOcean, Telecloud ECS) | **Compatible** (Nginx/Caddy static + `/api/share` proxy) | **Compatible** (Nginx/Caddy static) | **Compatible** (`pm2` single-instance or `systemd` + Nginx `100m` body limit) | **Compatible** (local `mongod` on 4 GB+ RAM VPS, or external Atlas) | Compatible (external or self-hosted object storage/disk) | Requires OS administration, TLS setup (Certbot), firewalling, backup automation, and porting `client/api/share.ts` into Express/Node if leaving Vercel. |
| **4. Cloud Servers / PaaS** (e.g., Render, Railway, Fly.io, Ethio Telecom Telecloud) | **Compatible** (static/edge) | **Compatible** (static/edge) | **Compatible** (native Node.js service) | **External required** on most PaaS (e.g., MongoDB Atlas) | N/A (external) | PaaS free tiers (e.g., Render Free) spin down after 15 min idle, wiping `_cachedToken` and causing ~60s cold starts; 512 MB RAM tiers risk OOM on concurrent 100 MB uploads. |
| **5. Dedicated Servers** | **Compatible** | **Compatible** | **Compatible** | **Compatible** | Compatible | Full root control; highest fixed cost and hardware/OS maintenance overhead; overkill unless regulatory or extreme workload needs exist. |
| **6. Static Frontend Hosting** (e.g., Vercel, Cloudflare Pages, Netlify, Render Static) | **Compatible** (Vercel executes `client/api/share.ts`; static-only hosts skip `/api/share`) | **Compatible** (pure static SPA) | **Incompatible** (requires persistent Node process, not static hosting) | **Incompatible** | N/A | Static-only hosts (e.g., Render Static Sites) will not execute `client/api/share.ts` unless rewritten as Cloudflare Pages Functions / Netlify Functions / backend route. |
| **7. Managed Database Services** (e.g., MongoDB Atlas) | N/A | N/A | N/A | **Fully Compatible** (`mongoose@9.3.3`) | N/A | Free M0 tier capped at 512 MB storage, shared CPU/RAM, no automated continuous cloud backups; requires outbound TCP 27017 / SRV from backend. |
| **8. Object Storage Services** (e.g., Cloudinary, Cloudflare R2, AWS S3) | Consumes public HTTPS URLs | Uploads via `server/` | Streams buffers via SDK | N/A | **Cloudinary: Native**; **S3/R2: Requires refactor** | Switching off Cloudinary requires replacing SDK upload streams, building image resizing (`sharp`), setting `Content-Disposition: inline` for PDFs, generating signed URLs for paid 3D models, and updating `StudioModelDetail.tsx` & `share.ts`. |

---

## 2. Ethio Telecom — Technical Assessment

### 2.1 Verified Capabilities (Official / Registry Information)
- **Domain Registration (`.et`):** Ethio Telecom is the exclusive official registry manager for `.et` domains via `myportal.ethiotelecom.et`.
  - Direct `.et` (e.g., `example.et`): **1,375 ETB/year** (multi-year discounts ~5% for 2 years up to 10% for 5+ years).
  - Second-level `.com.et`, `.net.et`, `.org.et`: **550 ETB/year**. (`.edu.et`, `.gov.et`, `.mil.et` require official verification letters.)
  - Nameserver (NS) configuration is managed via the Ethio Telecom hosting portal.
- **Shared Web Hosting (`myportal.ethiotelecom.et`):**
  - Uses **Plesk** control panel in Linux and Windows editions across Bronze, Silver, Gold, and Platinum tiers (e.g., entry Linux Bronze ~5 GB storage, 50 GB bandwidth, MySQL databases).
  - Linux shared hosting targets traditional PHP/CMS workloads and MySQL.
- **Telecloud (IaaS / Cloud Infrastructure):**
  - Built on Huawei Cloud Stack in local Addis Ababa data centers (supporting local Ethiopian data residency).
  - Provides **Elastic Cloud Servers (ECS)** (configurable vCPU, RAM, Linux/Windows OS), **Virtual Private Clouds (VPC)**, **Elastic Volume Service (EVS)** block storage, **Elastic IPs (EIP)**, Security Groups, object storage buckets, and Cloud Backup/Snapshots (CSBS/VBS).

### 2.2 Technical Compatibility with Yoseph Design
- **Domain (`.et` / `.com.et`):** Compatible with any frontend/backend host via nameserver delegation or DNS A/CNAME records.
- **Ethio Telecom Shared Hosting (Plesk):** Can serve static `admin/dist` and basic `client/dist` SPA files (with rewrite rules), **cannot** host MongoDB, and **cannot** reliably host `server/` if Node.js runtime is unavailable.
- **Telecloud ECS (Cloud VPS):** Fully capable of hosting the Node.js `server/`, Nginx reverse proxy, `client/dist`, `admin/dist`, and optionally local MongoDB (on >=4 GB RAM instances).

### 2.3 Unverified Information Requiring Provider Confirmation (Ethio Telecom)
- **Not verified:** Whether Plesk shared hosting tiers include a Node.js extension/selector, what Node.js version (v20/v22) is available, and whether outbound TCP port `27017` (MongoDB Atlas) or DNS SRV queries are permitted on shared hosting.
- **Not verified:** Exact per-hour / per-month Telecloud ECS vCPU/RAM/bandwidth tariff table, public IPv4 (EIP) pricing, and outbound bandwidth caps/overages (published publicly as **"Quotation required"** / portal-logged-in configuration, subject to 15% VAT).
- **Not verified:** Whether Ethio Telecom DNS portal supports `ALIAS`/`ANAME` apex flattening, custom TTLs, and full SPF/DKIM/DMARC TXT record length (`>255` chars for 2048-bit DKIM keys).
- **Not verified:** Accepted international vs. local payment integrations and SLA uptime guarantees for Telecloud ECS.

---

## 3. Yegara Host — Technical Assessment

### 3.1 Verified Capabilities (`yegara.com`)
- **Shared Hosting Plans:**
  - **Standard Plan:** Runs DirectAdmin; **does NOT support Node.js**.
  - **Premium Plan (cPanel):** **6,800 ETB/year** (includes a free `.com` domain); includes cPanel "Setup Node.js App" selector, unlimited NVMe storage (subject to acceptable-use/inode limits), daily backups, free SSL, and **local Ethiopian payment** (CBE, Telebirr).
  - **Shared Hosting Hard Limits (Verified):**
    - **100 concurrent processes** per account.
    - **20 simultaneous database connections** per account.
    - **150 outgoing emails/hour**.
    - **No local MongoDB:** MongoDB is **not** available on shared hosting; Node.js apps must connect to an external cloud MongoDB (e.g., MongoDB Atlas).
    - **No persistent background daemons/WebSockets:** Yegara explicitly states persistent processes (`pm2`, bots, heavy production APIs) require a Cloud VPS.
- **Cloud VPS Plans (Full Root SSH, Ubuntu/Debian/CentOS/Rocky Linux):**
  - **512 MB RAM / 1 vCPU / 10 GB SSD:** 640 ETB/month
  - **1 GB RAM / 1 vCPU / 25 GB SSD:** 960 ETB/month
  - **2 GB RAM / 1 vCPU / 50 GB SSD:** 1,920 ETB/month
  - **4 GB RAM / 2 vCPU / 80 GB SSD:** 2,900 ETB/month
  - **8 GB RAM / 4 vCPU / 160 GB SSD:** 6,000 ETB/month
  - **16 GB RAM / 8 vCPU / 320 GB SSD:** 11,600 ETB/month
  - **Datacenters:** Most VPS nodes are hosted in Europe (London / Germany via DigitalOcean/Hetzner infrastructure), with a specific US-based VPS Mini 40 GB option.
  - **Provisioning & Billing:** Standard stock (24–48 hours) vs. Instant setup (~10 min, higher rate); typically billed in 3-month or 6-month blocks via CBE/Telebirr.
- **Domain Policy (Verified):**
  - Yegara **does not register `.et` or `.com.et` domains** (must be registered via Ethio Telecom and pointed to Yegara nameservers).
  - Yegara does **not** sell `.com` domains standalone without a hosting plan.

### 3.2 Technical Compatibility with Yoseph Design
- **Yegara Premium Shared Hosting:**
  - Can host `admin/dist` and `client/dist` static files (without `/api/share` serverless Node execution unless routed via cPanel Node.js).
  - Limited fit for `server/`: Mongoose default `maxPoolSize: 100` would need explicit reduction (`maxPoolSize: 5–10`), `100 MB` in-memory Multer uploads risk hitting cPanel CloudLinux LVE memory limits, and shared Node.js passenger recycling clears in-memory `_cachedToken`.
- **Yegara Cloud VPS (2 GB+ RAM):**
  - Fully compatible with `server/` (`Node 22` + `pm2`/`systemd` + Nginx), `client/dist`, `admin/dist`, and local or Atlas MongoDB (4 GB+ recommended if co-hosting `mongod`).

### 3.3 Unverified Information Requiring Provider Confirmation (Yegara Host)
- **Not verified:** Exact CloudLinux LVE physical memory (RAM) cap, entry processes, and Node.js Selector maximum available Node version (specifically `v22.x`) on Yegara Premium Shared Hosting.
- **Not verified:** Whether outbound TCP `27017` and DNS SRV lookups to MongoDB Atlas are unblocked by default in Yegara Premium cPanel firewall.
- **Not verified:** Exact monthly/quarterly pricing difference between "Standard Stock" and "Instant Deployment" VPS tiers, and included monthly outbound bandwidth caps per VPS tier.

---

## 4. International Hosting, Cloud Services & Cost-Related Information

All pricing below reflects verified published information from official provider documentation as of December 2026.

| Service & Role | Pricing Model | Free-Tier Limitations | Paid-Tier Costs | Billing Period | Official Pricing URL |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Vercel** (Current: `client`, `admin`) | Per-seat + usage limits | **Hobby ($0):** **Non-commercial use only**; 100 GB Fast Data Transfer, 1M edge/function invocations, 4 CPU-hrs, pauses when limits hit | **Pro:** $20/seat/mo (includes $20 credit, 1 TB transfer, 10M edge requests, commercial use allowed) | Monthly | https://vercel.com/pricing |
| **Render** (Current: `server`) | Workspace + per-service compute | **Free ($0):** 512 MB RAM, ~0.1 CPU; **spins down after 15 min idle** (~60s cold start, wipes `_cachedToken`); 750 hrs/mo; Hobby workspace 5 GB egress | **Starter:** $7/mo (512 MB RAM, 0.5 CPU, always-on); **Standard:** $25/mo (2 GB RAM, 1 CPU); Pro Workspace $25/mo; Disk $0.25/GB/mo; Overage $0.15/GB | Monthly | https://render.com/pricing |
| **MongoDB Atlas** (Current: DB) | Tiered / hourly cluster | **M0 ($0):** 512 MB storage, shared RAM/vCPU, no continuous backups, paused if inactive long-term | **Flex:** from $0.011/hr (~$8–$30/mo cap, 5 GB); **Dedicated M10:** from $0.08/hr (~$56.94/mo, 2 GB RAM, 10 GB+ storage, replica set) | Hourly / Monthly | https://www.mongodb.com/pricing |
| **Cloudinary** (Current: Images, PDFs, 3D) | Shared monthly credit pool (1 credit = 1,000 transforms OR 1 GB storage OR 1 GB image bandwidth) | **Free ($0):** 25 credits/mo (e.g., heavy 100 MB 3D file downloads consume 1 credit per 10 downloads at 1 GB/credit) | **Plus:** $99/mo ($89/mo annual) for 225 credits; **Advanced:** $249/mo ($224/mo annual) for 600 credits + custom CNAME | Monthly / Annual | https://cloudinary.com/pricing |
| **Resend** (Current: Product Emails) | Email volume tiers | **Free ($0):** 3,000 emails/mo, **100 emails/day cap**, 3 domains; pauses when capped | **Pro:** $20/mo (50,000 emails/mo, no daily cap, 10 domains, $0.90/1k overage) | Monthly | https://resend.com/pricing |
| **AbstractAPI** (Current: Optional Email Check) | Per-product request quota | **Free ($0):** 100 total credits/requests, 3 req/sec rate limit | **Starter:** ~$17/mo (~5,000 req/mo); **Standard/Pro:** ~$32–$39+/mo | Monthly | https://www.abstractapi.com/api/email-validation-api#pricing |
| **Cloudflare Pages** (Alt Static + Functions) | Per-tier + Workers compute | **Free ($0):** **Unlimited static bandwidth**, 500 builds/mo, 20k files, 25 MiB max file, 100k Workers req/day | **Pro:** $20–$25/mo (5 concurrent builds, 100k files) | Monthly | https://pages.cloudflare.com / https://www.cloudflare.com/plans/ |
| **Netlify** (Alt Static + Functions) | Credit pool (20 cr/GB egress, 15 cr/prod deploy) | **Free ($0):** 300 credits/mo (~15 GB bandwidth if bandwidth-only); pauses when exhausted | **Pro:** $20/mo (3,000 credits/mo, team RBAC, 30-day logs) | Monthly | https://www.netlify.com/pricing/ |
| **Cloudflare R2** (Alt Object Storage for 3D/PDF) | Storage + Operations (**$0 egress**) | **Free ($0):** 10 GB-mo storage, 1M Class A writes, 10M Class B reads/mo, **zero egress fees** | Standard storage $0.015/GB-mo ($0.0185/GB-mo starting Jan/Mar 2027); Class A $4.50/M; Class B $0.36/M | Monthly usage | https://developers.cloudflare.com/r2/pricing/ |
| **DigitalOcean** (Alt VPS) | Hourly/monthly Droplets | No permanent free tier | **Basic SSD:** 2 GB/1 vCPU $12/mo (50 GiB); 4 GB/2 vCPU $24/mo (80 GiB); 8 GB/4 vCPU $48/mo (160 GiB); Premium AMD 2 GB $14/mo | Per-second (monthly cap) | https://www.digitalocean.com/pricing/droplets |
| **Railway** (Alt PaaS) | Subscription + metered usage | **Free ($0):** $5/mo credit, sleeps when idle | **Hobby:** $5/mo (incl. $5 credit); **Pro:** $20/mo (incl. $20 credit); overages ~$10/GB RAM, $20/vCPU, $0.05/GB egress | Monthly | https://railway.com/pricing |
| **Fly.io** (Alt Micro-VM PaaS) | Pure pay-as-you-go | No general free tier for new accounts (card required) | ~ $2.19/mo (256 MB), ~$4.39/mo (512 MB), ~$8.78/mo (1 GB) + $0.15/GB-mo volumes + $0.02/GB egress | Per-second | https://fly.io/docs/about/pricing/ |
| **Yegara Host** (Local Shared / VPS) | Annual (Shared) / Multi-month (VPS) | None | **Premium Shared:** 6,800 ETB/yr; **VPS:** 640 (512 MB), 960 (1 GB), 1,920 (2 GB), 2,900 (4 GB), 6,000 (8 GB), 11,600 (16 GB) ETB/mo | Annual / 3–6 mo | https://yegara.com |
| **Ethio Telecom** (`.et` Domain, Hosting, Telecloud) | Annual (Domains/Shared) / Cloud IaaS | None | **`.et`:** 1,375 ETB/yr; **`.com.et`:** 550 ETB/yr; **Shared Hosting & Telecloud ECS:** **Quotation required** / portal quote (+15% VAT) | Annual / Cloud term | https://myportal.ethiotelecom.et |
| **Google Workspace** (Business Email) | Per user/month | None | **Business Starter:** $7.00/user/mo (annual) or $8.40/user/mo (flexible), 30 GB storage | Monthly / Annual | https://workspace.google.com/pricing |
| **Zoho Mail** (Business Email) | Per user/month | **Free:** Up to 5 users, 5 GB/user, web/mobile only (no IMAP/POP) | **Mail Lite:** $1.00 (5 GB) or $1.25 (10 GB)/user/mo; **Mail Premium:** $4.00/user/mo (50 GB) | Annual | https://www.zoho.com/mail/zohomail-pricing.html |
| **Monitoring & Error Tracking** (e.g., Sentry / UptimeRobot) | Tiered SaaS | Typically limited free events/monitors (exact current tier limits: **Verify on provider site before signup**) | **Quotation required** / tiered paid plans | Monthly / Annual | — |

---

## 5. Key Cost & Architecture Observations (Factual Only)

1. **Vercel Hobby Terms:** Vercel's published Hobby tier explicitly restricts usage to **non-commercial, personal projects**. An active e-commerce storefront (`Yoseph Design`) operating commercially falls outside Hobby terms and requires a commercial tier (e.g., Vercel Pro at $20/seat/month) or an alternative host allowing commercial traffic on free/paid tiers.
2. **Cloudinary Bandwidth vs. 100 MB 3D Models:** Because `server/` allows 3D model uploads up to `100 MB` on Cloudinary `raw` storage and `GET /api/models/:productId/download` points clients to Cloudinary, **10 downloads of a 100 MB file consume 1 GB = 1 Cloudinary credit** (out of 25 total monthly credits on the Free plan). High 3D download volume will rapidly exhaust Cloudinary Free bandwidth credits compared to zero-egress object storage (e.g., Cloudflare R2).
3. **Render Free Tier vs. Admin Auth:** Render's Free Web Service ($0) uses 512 MB RAM and spins down after 15 minutes of inactivity. Spin-downs immediately wipe `_cachedToken` in `server/src/index.ts`, logging out the admin, and 512 MB RAM leaves tight headroom for 100 MB `multer.memoryStorage()` upload buffers.
4. **Payment Currency & Local Constraints in Ethiopia:** Ethio Telecom and Yegara Host accept ETB via local channels (CBE, Telebirr), whereas international SaaS providers (Vercel, Render, MongoDB Atlas, Cloudinary, Resend, AbstractAPI, DigitalOcean, Cloudflare) generally require USD international credit/debit cards.
