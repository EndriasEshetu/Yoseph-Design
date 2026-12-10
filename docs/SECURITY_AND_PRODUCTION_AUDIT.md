# Security and Production Readiness Audit — Yoseph Design

**Assessment Date:** December 10, 2026  
**Methodology:** Read-only static source inspection across `client/`, `admin/`, `server/`, root configurations, and `npm audit` / `npm audit --omit=dev` execution. Zero source files were modified.

---

## 1. Executive Summary & Audit Domain Coverage

| Audit Area | Current Status | Highest Severity |
| :--- | :--- | :--- |
| **Secret Management** | Hardcoded fallback token secrets; default admin credentials in source & UI | **Critical** |
| **Authentication Security** | Stateful single-token admin auth without HMAC check/expiry; stateless 30-day client tokens | **High** |
| **Authorization & RBAC** | `POST /api/orders` allows client-controlled `status`, `price`, and `total` (bypasses payment check) | **Critical** |
| **Password Handling** | `crypto.scryptSync` + 32-byte salt + `timingSafeEqual` (strong); min length 6, no complexity/lockout | **Medium** |
| **Token Management** | Tokens stored in `localStorage`; admin token never expires and breaks on restart | **High** |
| **CORS Configuration** | `cors({ origin: true })` reflects any arbitrary origin | **High** |
| **Rate Limiting** | None on login, registration, contact, newsletter, or 100 MB uploads | **High** |
| **Input Validation** | Mongoose basic types only on products/studio/orders; no Zod/Joi validation on backend | **High** |
| **File Upload Security** | Paid 3D files publicly accessible on Cloudinary; 100 MB `memoryStorage` DoS; SVG XSS vector; `multer` CVEs | **Critical** |
| **Database Access Restrictions** | Mongoose connection only; no query sanitization/timeouts or production indexes | **Medium** |
| **Security Headers** | `helmet` absent; no CSP, HSTS, `X-Frame-Options`, or `X-Content-Type-Options` | **Medium** |
| **HTTPS Requirements** | Not enforced in Express (`trust proxy` / HSTS absent); Vercel/Render terminate TLS | **Medium** |
| **Error Handling** | Raw `err.message` returned in HTTP 500 JSON; no centralized Express/Multer error middleware | **Medium** |
| **Logging** | `console.log`/`console.error` only; no audit trail; leftover `127.0.0.1:7820` debug fetch in `client/` | **Medium** |
| **Dependency Vulnerabilities** | 31 total (`npm audit`), 18 runtime production (`npm audit --omit=dev`), 7 Critical total / 4 Critical prod | **Critical** |
| **Admin Dashboard Protection** | Public `/login` route with default credential hint in error toast; no IP restriction or MFA | **Medium** |

---

## 2. Critical Findings

### C-01: Client-Controlled Order Price, Total, and Status (Payment / Access Bypass)
- **Affected:** `server/`, `client/`
- **Location:** `server/src/index.ts:777-790`, `server/src/store.ts:115-124`, `client/src/context/ShopContext.tsx:70-89`
- **Explanation:** `POST /api/orders` accepts `req.body` and passes `{ ...body, userId: payload?.userId }` directly into `createOrder()`, which executes `Order.create({ ...order, orderId, date })`. The backend neither fetches authoritative product prices from MongoDB nor strips/forces `status: "pending"`.
- **Potential Impact:** Any attacker (with or without a client account) can submit `status: "processed"` and `total: 0` (or `price: 0.01`) for any product. Combined with a client token, `hasConfirmedPurchase()` (`server/src/index.ts:336-346`) immediately treats the forged order as a confirmed purchase (`status: { $in: ["processed", "shipped", "delivered"] }`).
- **Suggested Investigation / Correction:** Explicitly whitelist allowed input fields (`items: [{ productId, quantity }]`, `customer`), fetch `Product` records from MongoDB to compute `price` and `total` server-side, and hardcode `status: "pending"` on creation.

### C-02: Paid 3D Model Assets Stored as Unauthenticated Public Cloudinary URLs
- **Affected:** `server/`, `admin/`
- **Location:** `server/src/index.ts:685-707`, `server/src/index.ts:928-992`, `admin/src/components/admin/ModelManagement.tsx:123-149`
- **Explanation:** Although `GET /api/models/:productId/download` enforces `requireClient`, a confirmed paid order, and a `ClientModelAccess` grant, the endpoint simply returns `{ url: matchedFile.url }` pointing to a public, unauthenticated `https://res.cloudinary.com/.../raw/upload/...` URL. Furthermore, `GET /api/products` (`server/src/index.ts:719-725`) returns the entire `Product` document—including `modelFiles[].url`—to **every unauthenticated public visitor**.
- **Potential Impact:** Any unauthenticated user inspecting `GET /api/products` network responses in browser DevTools can read every paid 3D model's Cloudinary download URL directly, completely bypassing client login, purchase verification, and `ClientModelAccess` grants.
- **Suggested Investigation / Correction:** Strip `modelFiles[].url` from public `GET /api/products` and `GET /api/products/:id` responses (return only `{ format }` publicly), upload paid 3D assets as `type: "authenticated"` or `"private"` in Cloudinary (or private S3/R2 bucket), and issue short-lived signed URLs (or stream through the backend) inside `/api/models/:productId/download`.

### C-03: Hardcoded Fallback Signing Secrets & Default Admin Credentials Exposed in Source/UI
- **Affected:** `server/`, `admin/`
- **Location:** `server/src/index.ts:139-158`, `admin/src/components/admin/AdminLogin.tsx:35`
- **Explanation:**
  - `TOKEN_SECRET` falls back to `"fallback-token-secret-change-me"` and `CLIENT_TOKEN_SECRET` falls back to `"fallback-client-secret-change-me"`. Neither variable is listed in `server/.env` or `server/.env.example`.
  - If `adminsettings` is empty, `getOrCreateAdmin()` seeds `admin@example.com` / `admin123`.
  - `AdminLogin.tsx:35` displays `toast.error("Invalid credentials. Use admin@example.com / admin123")` on any failed login attempt.
- **Potential Impact:** Anyone reading the public/source repository (or triggering a failed login on the live admin URL) learns the bootstrap credentials. If `CLIENT_TOKEN_SECRET` is not set in production, attackers can forge valid 30-day client tokens for any `userId`.
- **Suggested Investigation / Correction:** Fail startup if `TOKEN_SECRET` / `CLIENT_TOKEN_SECRET` are missing in production; remove the credential hint from `AdminLogin.tsx`; require bootstrap admin credentials via environment variables or one-time CLI setup.

### C-04: Critical Vulnerabilities in Production & Workspace Dependencies
- **Affected:** `server/`, root workspace
- **Location:** `package-lock.json`, `server/package.json`
- **Explanation:** Running `npm audit --omit=dev` (runtime dependencies) reported **18 vulnerabilities (2 moderate, 12 high, 4 critical)**; full workspace `npm audit` reported **31 vulnerabilities (1 low, 5 moderate, 18 high, 7 critical)**. Critical advisories include:
  - `mongodb` (`>=7.0.0 <7.8.0`, resolved `7.1.1` via `mongoose@9.3.3`): SRV validation redirect (`GHSA-qmhq-mh7j-xr7c`) & timeout reply exposure (`GHSA-77w5-j825-v4qm`).
  - `proxy-addr` (`1.1.0 - 2.0.7`, via `express@4.22.1`): IP spoofing via IPv4-mapped IPv6 trust subnet (`GHSA-jqcg-44mw-7w3h`).
  - `tar` (`<=8.0.1`): Multiple critical archive extraction/path overwrite advisories.
  - `cross-spawn` (`7.0.0 - 7.1.0`) & `shell-quote` (`<=1.8.4`, via `concurrently@9.2.1`): Dev/build command-injection advisories.
- **Potential Impact:** Database traffic redirection/data leakage under SRV or timeout edge cases; IP allowlist/rate-limit spoofing if Express `trust proxy` is enabled.
- **Suggested Investigation / Correction:** Evaluate `npm audit fix` / upgrading `mongoose`, `express`, and `tar` in a dedicated testing branch prior to production launch.

---

## 3. High Findings

### H-01: Wildcard-Equivalent CORS Configuration
- **Affected:** `server/`
- **Location:** `server/src/index.ts:52`
- **Explanation:** `app.use(cors({ origin: true }))` dynamically echoes any `Origin` header in `Access-Control-Allow-Origin`.
- **Potential Impact:** Any third-party website can issue cross-origin XHR/fetch requests against the API from a user's browser (note: Bearer tokens in `localStorage` prevent classic cookie CSRF, but permissive CORS increases API abuse surface and violates defense-in-depth).
- **Suggested Investigation / Correction:** Restrict `origin` to an explicit `ALLOWED_ORIGINS` allowlist loaded from environment variables.

### H-02: Broken, Stateful, Non-Expiring Admin Token Validation
- **Affected:** `server/`
- **Location:** `server/src/index.ts:160-169`, `server/src/index.ts:235-239`, `server/src/index.ts:914`
- **Explanation:** `createAdminToken()` generates an HMAC-SHA256 hash, but `isValidAdminToken()` ignores `TOKEN_SECRET` entirely and only checks `token === _cachedToken` in process memory. There is no expiration timestamp check, no multi-session support, and `_cachedTokenEmail` is a single global string.
- **Potential Impact:** (1) Admin tokens never expire while the server stays up; (2) any server restart/redeploy/spin-down (e.g., Render free tier sleep) logs out the admin; (3) horizontal scaling (>1 process/container) breaks admin authentication randomly across requests; (4) logging in from a second browser silently invalidates the first session.
- **Suggested Investigation / Correction:** Replace `_cachedToken` with stateless signed tokens (including `exp` and `adminEmail` verified via `crypto.timingSafeEqual`, plus token version/password-changed timestamp in `AdminSettings` for revocation).

### H-03: Complete Absence of Rate Limiting
- **Affected:** `server/`
- **Location:** `server/src/index.ts` (all routes)
- **Explanation:** No rate-limiting middleware (e.g., `express-rate-limit`) is configured on any route.
- **Potential Impact:**
  - Brute-force password attacks against `POST /api/auth/login` and `POST /api/client/auth/login`.
  - Automated spam flooding `POST /api/contact`, `POST /api/newsletter` (exhausting AbstractAPI paid credits and triggering DNS MX lookups), and `POST /api/orders`.
  - Unauthenticated or compromised-admin flooding of 100 MB uploads.
- **Suggested Investigation / Correction:** Apply tiered rate limits (strict on `/api/auth/*`, `/api/client/auth/*`, `/api/contact`, `/api/newsletter`; moderate globally).

### H-04: Missing Server-Side Input Validation & Mass Assignment Risks
- **Affected:** `server/`
- **Location:** `server/src/index.ts:737-756`, `792-801`, `1236-1248`, `1269-1287`
- **Explanation:**
  - `POST/PUT /api/products` and `POST/PUT /api/studio-models` pass raw `req.body` into Mongoose `.create()` / `.findByIdAndUpdate()`.
  - `PUT /api/orders/:id/status` passes `req.body.status` without validating against `OrderStatus` before querying (relies only on Mongoose).
  - `POST /api/products/:id` / `GET /api/products/:id` / `GET /api/studio-models/:id` do not validate MongoDB `ObjectId` format before calling `findById()`, causing Mongoose `CastError` HTTP 500s on malformed IDs.
  - Note: Client-side `ProductForm` validates with Zod, which is trivially bypassed via direct API calls.
- **Potential Impact:** Mass assignment of unintended fields (`__v`, `createdAt`, etc.), unhandled CastError 500s, invalid/negative prices if admin payload is malformed.
- **Suggested Investigation / Correction:** Add `zod` schema validation middleware on all backend `POST`/`PUT`/`PATCH` routes and `mongoose.isValidObjectId()` checks on `:id` params.

### H-05: File Upload Security & Memory DoS Risks
- **Affected:** `server/`
- **Location:** `server/src/index.ts:62-137`, `551-716`
- **Explanation:**
  - `multer.memoryStorage()` buffers up to **100 MB** (`modelUpload`) in Node.js heap/Buffer RAM per concurrent upload.
  - `upload` (`server/src/index.ts:71`) permits any `file.mimetype.startsWith("image/")`, which includes `image/svg+xml` (can execute embedded JavaScript if ever rendered directly) and trusts client-supplied `Content-Type` without magic-byte inspection.
  - `modelUpload` (`server/src/index.ts:122-133`) checks only `file.originalname.toLowerCase().endsWith(ext)` without inspecting binary headers.
  - `multer@2.1.1` has **6 High-severity CVEs** (`GHSA-72gw-mp4g-v24j`, `GHSA-3p4h-7m6x-2hcm`, `GHSA-wc9g-mqfw-jrwm`, `GHSA-qvfw-j98x-7q72`, `GHSA-535w-7cp7-47q4`, `GHSA-q7qp-rjg7-q26m`) covering DoS and `fileFilter` size-limit bypass race conditions.
- **Potential Impact:** Server crash (OOM) during large/aborted uploads, bypass of upload size limits via `multer` CVEs, or upload of disguised arbitrary files.
- **Suggested Investigation / Correction:** Upgrade `multer` to patched version (`>2.4.0`), restrict image MIME types explicitly (`image/jpeg`, `image/png`, `image/webp`, `image/avif`) excluding SVG, validate magic bytes (`file-type`), and consider direct-to-storage signed uploads for 100 MB 3D files instead of buffering through Express RAM.

### H-06: High-Severity Runtime & Build Dependencies
- **Affected:** `server/`, `client/`, `admin/`
- **Location:** `package-lock.json`
- **Explanation:** `npm audit --omit=dev` flags 12 High vulnerabilities including `body-parser <=1.20.8`, `path-to-regexp <0.1.13`, `react-router 6.0.0 - 7.18.4` (`react-router-dom@7.9.3`), `zod <4.6.6` (`zod@4.1.11`), `lodash`, `postcss`, `rollup`, `nanoid`, and `source-map-js`.
- **Potential Impact:** ReDoS in Express routing/query parsing, `body-parser` size-limit bypass DoS, React Router open-redirect/XSS vectors.
- **Suggested Investigation / Correction:** Audit and upgrade Express, `react-router-dom`, `zod`, and transitive packages.

---

## 4. Medium Findings

### M-01: Bearer Tokens Stored in `localStorage` (XSS Exposure)
- **Affected:** `admin/`, `client/`
- **Location:** `admin/src/store/adminAuthStore.ts:47-49`, `client/src/store/clientAuthStore.ts:66-68`
- **Explanation:** Zustand `persist` saves `token` in `localStorage` (`admin-auth-storage`, `client-auth-storage`). Any XSS vulnerability in the origin can read both admin and client tokens.
- **Potential Impact:** Session hijacking if XSS occurs or via malicious browser extensions.
- **Suggested Investigation / Correction:** Consider `HttpOnly`, `Secure`, `SameSite` cookies for admin sessions (noting cross-origin considerations if API and frontend sit on different subdomains/domains) and strict CSP headers.

### M-02: Missing HTTP Security Headers
- **Affected:** `server/`, `client/`, `admin/`
- **Location:** `server/src/index.ts`, `client/vercel.json`, `admin/vercel.json`
- **Explanation:** Express does not use `helmet`; neither `vercel.json` configures `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options`, `X-Content-Type-Options`, or `Referrer-Policy`.
- **Potential Impact:** Increased exposure to clickjacking, MIME sniffing, and XSS amplification.
- **Suggested Investigation / Correction:** Add `helmet()` in `server/src/index.ts` and security headers in frontend hosting config (ensuring CSP allows Google Docs Viewer iframe on `/studio`, Cloudinary, and Google Fonts).

### M-03: Unescaped HTML Interpolation in Newsletter Product Emails
- **Affected:** `server/`
- **Location:** `server/src/index.ts:302-309`
- **Explanation:** `sendProductAnnouncement` interpolates `${product.name}`, `${product.description}`, and `${productUrl}` directly into an HTML email template without HTML escaping (unlike `client/api/share.ts`, which properly uses `escapeHtml`).
- **Potential Impact:** Broken email formatting or HTML injection in subscriber emails if product text contains `<` / `>` / `"` characters.
- **Suggested Investigation / Correction:** Apply HTML entity escaping to all interpolated fields before building the email HTML string.

### M-04: Client-Side Admin Route Guard & Heavy Token Validation Check
- **Affected:** `admin/`
- **Location:** `admin/src/components/admin/ProtectedRoute.tsx:5-12`, `admin/src/App.tsx:22-40`
- **Explanation:** `ProtectedRoute` checks only `isAuthenticated` from `localStorage`. On mount, `App.tsx` validates the token by calling `GET /api/orders`—which downloads **all orders** in the database solely to check for HTTP 401.
- **Potential Impact:** Unnecessary bandwidth/DB load on admin load; UI shell briefly renders if `localStorage` is tampered with (though API data calls fail with 401).
- **Suggested Investigation / Correction:** Add a lightweight `GET /api/auth/me` endpoint for token verification.

### M-05: Weak Password Policy & Missing Account Recovery
- **Affected:** `server/`, `admin/`, `client/`
- **Location:** `server/src/index.ts:379`, `502`, `client/src/pages/ModelAccessPage.tsx:44`, `admin/src/components/admin/SettingsManagement.tsx:141`
- **Explanation:** Minimum password length is 6 characters with no complexity check, no breach check, and no password-reset flow for clients or admin.
- **Potential Impact:** Susceptibility to weak/guessable passwords; manual DB intervention required if admin or client forgets password.
- **Suggested Investigation / Correction:** Enforce >=10–12 character minimum and add an email-verified password reset flow.

### M-06: Verbose Internal Error Exposure & Missing Express Error Middleware
- **Affected:** `server/`
- **Location:** `server/src/index.ts` (all `catch (err: any)` blocks returning `res.status(500).json({ error: err.message })`)
- **Explanation:** Database errors, Mongoose validation details, or Cloudinary SDK messages are returned directly to clients. Multer rejections (`Only image files are allowed`, `File too large`) have no custom 4-argument Express error handler, causing Express to return default HTML stack traces in non-production or plain 500 responses.
- **Potential Impact:** Internal technology/schema leakage and inconsistent JSON error responses.
- **Suggested Investigation / Correction:** Add centralized error-handling middleware returning HTTP 400/413 for Multer errors and generic messages for 500 errors while logging details server-side.

### M-07: Leftover Debug Telemetry Request in Storefront Production Code
- **Affected:** `client/`
- **Location:** `client/src/context/CartContext.tsx:68-70`
- **Explanation:** `useCart()` executes `fetch('http://127.0.0.1:7820/ingest/2ac2eff3-ff6b-4709-856e-6f4cc9b8f30c', ...)` on every hook invocation.
- **Potential Impact:** Triggers failed localhost network requests in every visitor's browser console, degrades performance, and may trigger browser local-network access warnings.
- **Suggested Investigation / Correction:** Remove lines 68–70 before production release.

### M-08: Unprotected Admin Login Surface & No Audit Trail
- **Affected:** `admin/`, `server/`
- **Location:** `admin/src/App.tsx:45`, `server/src/index.ts:241-266`
- **Explanation:** Admin login is publicly reachable without IP allowlisting, MFA, or failed-login logging. Admin actions (deleting products/messages/subscribers, changing order status, granting 3D access) produce no persistent audit log.
- **Potential Impact:** Difficulty detecting unauthorized admin access or investigating data modifications.
- **Suggested Investigation / Correction:** Add login attempt logging, optional IP/Cloudflare Access gating on the admin subdomain, and an audit log collection for sensitive mutations.

---

## 5. Low & Informational Findings

| ID | Severity | Affected | Location | Finding & Impact |
| :--- | :--- | :--- | :--- | :--- |
| **L-01** | Low | `server/` | `server/src/store.ts:297-353` | `getDashboardStats()` loads the entire `Order` collection into memory (`Order.find()`) instead of using MongoDB `$group` aggregation; will degrade memory/latency as order volume grows. |
| **L-02** | Low | `server/` | `server/src/index.ts:297-314`, `741` | `notifySubscribersAboutProduct` has no unsubscribe link/mechanism in announcement emails and logs failures only to stdout. |
| **L-03** | Low | `client/` | `client/src/components/CheckoutModal.tsx:50-52` | Toast tells customers *"A confirmation email has been sent to you"*, which is inaccurate—no order confirmation email is sent by the backend. |
| **L-04** | Low | `client/` | `client/src/App.tsx:19` & `client/src/components/MainLayout.tsx:34` | Duplicate `<CartProvider>` nesting (`MainLayout` shadows `App`'s `CartProvider`). |
| **L-05** | Low | `client/`, `admin/` | `client/tsconfig.app.json:16`, `admin/tsconfig.app.json:16` | TypeScript `"strict": false` weakens compile-time null/type safety. |
| **L-06** | Informational | `client/` | `client/src/assets/video_2026-12-10_09-24-32.mp4`, `client/public/3D-descriptions/1761161024950_1.3-Real-World-Applications-of-Machine-Learning.pdf` | Unused 2.08 MB video asset and placeholder Machine Learning PDF shipped in repository; `client/src/assets/yoseph.png` is 2.16 MB unoptimized PNG. |
| **L-07** | Informational | `admin/`, `client/` | `admin/src/pages/admin/*`, `admin/src/data/mockOrders.ts`, `client/src/store/cartStore.ts` | Dead/unused template files remain in the repository (`admin/src/pages` excluded from `tsconfig.app.json`). |
| **L-08** | Informational | `client/`, `server/` | `Hero.tsx`, `data/products.ts`, `StudioModelDetail.tsx` | External reliance on `storage.googleapis.com/dala-prod-public-storage/...` for seed/hero images and `docs.google.com/gview` for PDF viewing (breaks if those third-party URLs expire or PDFs become non-public). |
| **L-09** | Informational | `server/` | `server/src/index.ts:283` | `RESEND_FROM` defaults to `onboarding@resend.dev`, which Resend restricts for production multi-recipient delivery. |
