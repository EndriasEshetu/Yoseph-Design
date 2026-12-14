# Pre-Deployment Checklist — Yoseph Design

**Assessment Date:** December 10, 2026  
**Scope:** End-to-end technical checklist to complete before purchasing a custom domain, provisioning final hosting, and switching traffic to production.

---

## 1. Domain Preparation
- [ ] **Finalize Domain Name & Extension:** Choose target domain (e.g., `.et` / `.com.et` via Ethio Telecom `myportal.ethiotelecom.et`, or international TLD via registrar).
- [ ] **Plan Subdomain Architecture:** Confirm hostnames for:
  - Storefront: apex + `www.<domain>`
  - Admin Dashboard: `admin.<domain>` (or chosen private/obscure subdomain)
  - Backend API: `api.<domain>`
- [ ] **Identify DNS Authority:** Decide where authoritative DNS nameservers will live (e.g., registrar DNS, Cloudflare DNS, or hosting provider DNS) and verify `.et` registrar NS update workflow if using Ethio Telecom.
- [ ] **Plan Business Email Address:** Provision custom domain email (replacing `yosephdesign@gmail.com` where desired) and dedicated transactional sending domain/subdomain for Resend (`RESEND_FROM`).

## 2. Hosting Prerequisites
- [ ] **Storefront Hosting Capability:** Confirm support for static SPA fallback (`/* -> /index.html` HTTP 200) **and** decide how `/api/share` (`client/api/share.ts`) crawler Open Graph previews will run (Vercel serverless function vs. custom Node/Edge proxy if not using Vercel).
- [ ] **Admin Hosting Capability:** Confirm static SPA hosting with rewrite to `/index.html` and optional access control (IP allowlist / Cloudflare Access).
- [ ] **Backend Runtime Capability:** Confirm **persistent Node.js v20/v22 LTS process** (minimum 1 GB–2 GB RAM recommended if handling 100 MB 3D uploads in memory), outbound TCP 27017 + DNS SRV (MongoDB Atlas), outbound HTTPS 443 (Cloudinary, Resend, AbstractAPI), and outbound DNS 53 (MX verification).
- [ ] **Reverse Proxy Limits (if VPS/Cloud):** Verify proxy allows `>=100 MB` request bodies (`client_max_body_size 100m;` in Nginx) and `>=60–120s` upstream timeouts for Cloudinary streams.
- [ ] **Database & Media Accounts:** Confirm active MongoDB Atlas cluster, Cloudinary account, Resend account, and (optional) AbstractAPI key with billing/quota alerts configured.

## 3. Code & Security Configuration (Pre-Launch Blockers)
- [ ] **Remove Order Price/Status Tampering (`server/src/index.ts`, `store.ts`):** Compute order item prices and `total` server-side from `Product` records and force `status: "pending"` on `POST /api/orders`.
- [ ] **Protect Paid 3D Model URLs (`server/src/index.ts`):** Public product responses expose formats and `has3D` only; admin product reads use the authenticated admin endpoint. 3D uploads must use Cloudinary authenticated raw delivery, with short-lived signed download URLs after purchase and access-grant checks.
- [ ] **Enforce Signing Secrets (`server/src/index.ts`):** Set strong random `TOKEN_SECRET` and `CLIENT_TOKEN_SECRET` in production environment variables and remove hardcoded fallback strings.
- [ ] **Fix Admin Token Validation (`server/src/index.ts`):** Replace single in-memory `_cachedToken` with stateless expiring HMAC/JWT verification (or database-backed session store).
- [ ] **Restrict CORS (`server/src/index.ts:52`):** Replace `cors({ origin: true })` with explicit production allowlist (`https://www.<domain>`, `https://<domain>`, `https://admin.<domain>`).
- [ ] **Remove Debug & Credential Leaks:**
  - Delete leftover `fetch('http://127.0.0.1:7820/ingest/...')` in `client/src/context/CartContext.tsx:68-70`.
  - Remove `"Use admin@example.com / admin123"` from `admin/src/components/admin/AdminLogin.tsx:35`.
- [ ] **Add Rate Limiting & Security Headers:** Add `helmet` and `express-rate-limit` (especially on `/api/auth/login`, `/api/client/auth/*`, `/api/contact`, `/api/newsletter`, `/api/upload*`).
- [ ] **Sanitize & Validate Inputs:** Add Zod validation on backend `POST`/`PUT`/`PATCH` routes, `mongoose.isValidObjectId` checks, centralized Express/Multer error middleware, SVG exclusion from image uploads, and HTML escaping in `sendProductAnnouncement` (`server/src/index.ts:302-309`).
- [ ] **Remediate `npm audit` Vulnerabilities:** Update `mongoose`/`mongodb`, `multer`, `express` (`body-parser`, `path-to-regexp`, `proxy-addr`), `react-router-dom`, and `zod`; re-run `npm audit --omit=dev`.
- [ ] **Clean Up Assets & Copy:**
  - [x] Convert the 2.16 MB portrait PNG to a roughly 181 KB WebP.
  - [x] Remove the unused video and sample PDF; the seed PDF link is removed, and the migration script clears matching persisted links.
  - [ ] Review `npm run migrate-seed-images -w server` dry-run output, then run `npm run migrate-seed-images -w server -- --apply` to move database images to Cloudinary.
  - Align `CheckoutModal.tsx` confirmation toast (either implement real order confirmation email via Resend or update toast text).
  - Update hardcoded `yosephdesign@gmail.com` links if switching to a custom domain email.

## 4. Database Preparation
- [ ] **Provision Production MongoDB Cluster:** Ensure MongoDB 6.x–8.x compatibility; verify cluster region proximity to the backend server to minimize latency.
- [ ] **Configure Network Access:** Add backend server outbound IP(s) to MongoDB Atlas IP Access List (avoid `0.0.0.0/0` where static egress IPs exist).
- [ ] **Verify Database User Least Privilege:** Create dedicated application DB user with `readWrite` on the target database only (no Atlas org/project admin key).
- [ ] **Seed & Bootstrap Check:** Run `npm run seed -w server` if initializing an empty catalog, then verify seeded products and studio models.
- [ ] **Rotate Default Admin Credentials Immediately:** Log into admin dashboard on first boot (or create `AdminSettings` record beforehand) and immediately change `admin@example.com` and `admin123` to a strong admin email and password.
- [ ] **Create Recommended Indexes:** Add indexes on `orders.userId`, `orders.status`, `orders.createdAt`, and `products.category` as data grows.

## 5. DNS Configuration
- [ ] **Create Web Records:** Point `@` / `www` (Storefront), `admin` (Admin), and `api` (Backend) using `A` or `CNAME` records to hosting targets.
- [ ] **Create Email Authentication Records:**
  - `MX` records for inbound custom-domain mail.
  - `TXT` (`SPF`) authorizing inbound mail host and Resend (or dedicated `send.` subdomain).
  - `DKIM` (`TXT`/`CNAME`) from email provider and Resend domain verification dashboard.
  - `TXT` at `_dmarc` (`p=none` initially for monitoring, then `p=quarantine`/`reject`).
- [ ] **Verify DNS Propagation:** Confirm resolution of `A`/`CNAME`/`MX`/`TXT` records globally (`dig` / `nslookup`) before issuing TLS certificates.

## 6. SSL / HTTPS Configuration
- [ ] **Provision Certificates:** Ensure valid TLS certificates cover apex domain, `www`, `admin`, and `api` subdomains (Vercel/Render/Cloudflare auto-provision; VPS requires Certbot/Let's Encrypt or Caddy auto-TLS).
- [ ] **Enforce HTTPS Redirects:** Redirect all HTTP (`:80`) traffic to HTTPS (`:443`) across storefront, admin, and API.
- [ ] **Verify Mixed Content & Web APIs:** Confirm zero HTTP requests in browser DevTools and verify `navigator.share` / `navigator.clipboard` work under HTTPS.

## 7. Deployment Requirements
- [ ] **Configure Backend Environment Variables:** Set `PORT`, `MONGODB_URI`, `TOKEN_SECRET`, `CLIENT_TOKEN_SECRET`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLIENT_URL`, `RESEND_API_KEY`, `RESEND_FROM`, `ABSTRACTAPI_EMAIL_KEY`, and `ALLOWED_ORIGINS`.
- [ ] **Configure Frontend Build Variables:**
  - Storefront: `VITE_API_URL=https://api.<domain>`, `VITE_SITE_URL=https://www.<domain>`, plus `API_URL=https://api.<domain>` for `/api/share` serverless function.
  - Admin: `VITE_API_URL=https://api.<domain>`, `VITE_STORE_URL=https://www.<domain>`.
- [ ] **Build & Start Verification:**
  - Run `npm ci` at monorepo root.
  - Build `client`, `admin`, and `server` cleanly with zero TypeScript errors.
  - Start backend with `node dist/index.js` inside `server/` (or under `pm2`/`systemd` single-instance supervisor).
- [ ] **Configure SPA Rewrites:** Verify direct navigation to `/studio`, `/about`, `/contact`, `/3d-access`, and `/dashboard/products` returns `index.html` with HTTP `200` (not `404`).

## 8. Post-Deployment Testing Requirements
- [ ] **Storefront Smoke Tests:** Load `/`, filter categories, test search (`"under 1000"`, `"3D"`), add to cart, submit order, verify order appears in Admin.
- [ ] **Social Crawler OG Test:** Test `curl -A "TelegramBot" "https://www.<domain>/?product=<id>"` and WhatsApp/LinkedIn preview tools to verify `/api/share` returns product-specific OG tags and JPEG-transformed image URL.
- [ ] **Admin Functional Tests:** Login, create/edit/delete product, upload main + gallery images (verify Cloudinary URL), upload Studio PDF (verify inline Google Docs Viewer on `/studio`), upload a 3D model file (`.obj`/`.fbx`/etc.), update order status, grant/revoke `ClientModelAccess`.
- [ ] **3D Access End-to-End Test:** Register client on `/3d-access`, confirm download is blocked (`403`) before purchase/grant, confirm download works after confirmed order + admin grant, and verify public product responses do not leak model URLs.
- [ ] **Paid 3D Model Download Checklist:**
  - [ ] Unauthenticated: `GET /api/products` and `GET /api/products/:id` return each model file as `{ format }`, include boolean `has3D`, and contain no URL or Cloudinary `public_id`; unauthenticated model download returns `401`.
  - [ ] Logged in but unpaid: model download returns `403`.
  - [ ] Paid but not granted: model download returns `403`.
  - [ ] Paid and granted: model download returns a signed URL and it downloads the correct raw model.
  - [ ] Expired link: wait more than five minutes after the paid-and-granted response, then verify the signed URL no longer downloads the asset.
- [ ] **Migrate Existing Public 3D Assets:** Back up MongoDB and note Cloudinary recovery options. Deploy the new API/admin code, run `npm run migrate-3d-private -w server` to review the dry-run plan, then run `npm run migrate-3d-private -w server -- --apply`. Verify all paid downloads work and old public asset URLs fail; Cloudinary CDN invalidation may take time, and copies downloaded before migration cannot be revoked.
- [ ] **Email & Validation Tests:** Submit `/api/contact` and `/api/newsletter` with valid and invalid/disposable emails; trigger product creation to verify Resend announcement email arrives from custom `RESEND_FROM` without landing in spam; verify no `127.0.0.1:7820` console errors.
- [ ] **Security Smoke Tests:** Verify unauthorized `POST /api/products` returns `401`; verify tampered order `total`/`status` is rejected or overwritten; verify CORS blocks disallowed origins.

## 9. Backup and Recovery Preparation
- [ ] **Database Backups:** Enable automated snapshots (MongoDB Atlas M10+ or Flex backup policies) or schedule daily encrypted `mongodump --uri=... --archive` exports to off-server object storage; test `mongorestore` on a staging database.
- [ ] **Media Asset Backups:** Maintain a local or S3/R2 archive of original high-res product images, Studio PDFs, and 3D model files (`.rvt`, `.fbx`, `.obj`, `.skp`, `.3ds`, `.dwg`).
- [ ] **Secrets Backup:** Store all production `.env` values in a password manager / secrets vault (never in Git).
- [ ] **Rollback Runbook:** Document exact steps to revert frontend deployments (Vercel/static artifact rollback), revert backend commit/image tag, and restore database snapshot if a migration fails.
