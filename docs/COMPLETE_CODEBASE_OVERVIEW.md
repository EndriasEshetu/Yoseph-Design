# Complete Codebase Overview — Yoseph Design

**Assessment Date:** December 10, 2026  
**Repository:** `https://github.com/EndriasEshetu/Yoseph-Design.git` (Monorepo)  
**Scope:** Full read-only technical inspection of `client/`, `admin/`, `server/`, root configurations, and static assets.

> [!NOTE]
> All findings below are verified directly against source files, `package.json` manifests, `package-lock.json`, and `npm audit` output. Where the root `README.md` diverges from the actual implementation, the verified code behavior is documented and the discrepancy is explicitly noted.

---

## 1. Project Summary & Repository Inventory

**Yoseph Design** is an architectural furniture e-commerce platform, 3D model marketplace, and architecture/design studio portfolio. Contrary to multi-repo assumptions, the codebase is structured as a **single npm workspaces monorepo** (`package.json` at root) containing three deployable applications:

| Component | Workspace Path | Current Hosting (Reported) | Current Production URL | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **Public Storefront** | `client/` | Vercel | `https://yosephdesign.vercel.app` | Furniture & 3D catalog, cart, checkout, studio portfolio, client 3D access |
| **Admin Dashboard** | `admin/` | Vercel | `https://yoseph-design-admin.vercel.app` | Inventory, 3D model files, client access grants, studio, orders, inbox, settings |
| **Backend API** | `server/` | Render | Configured via `VITE_API_URL` | Express REST API, MongoDB persistence, Cloudinary media uploads, email services |
| **Root Workspace** | `/` | GitHub | `EndriasEshetu/Yoseph-Design` | Workspace orchestration (`concurrently`), `render.yaml`, shared lockfile, root `public/` |

### Verified Discrepancies Between `README.md` and Actual Source Code
1. **React Version:** `README.md` states React 18; `client/package.json` and `admin/package.json` actually declare `react: ^19.1.2` (resolved `19.2.4` in `package-lock.json`).
2. **Client Authentication & Paid 3D Access:** Implemented (`client/src/pages/ModelAccessPage.tsx`, `client/src/store/clientAuthStore.ts`, `server/src/models/ClientUser.ts`, `server/src/models/ClientModelAccess.ts`, `admin/src/components/admin/ClientAccessManagement.tsx`), though omitted from `README.md`.
3. **3D Model File Uploads:** `README.md` implies only URL entry for 3D formats; the code actually implements binary file uploads up to 100 MB via `POST /api/upload-model-file/:format` to Cloudinary raw storage (`server/src/index.ts`, `admin/src/components/admin/ModelManagement.tsx`).
4. **Transactional Email (`resend`):** `server/package.json` includes `resend: ^4.8.0` and `server/src/index.ts` sends new-product announcements to newsletter subscribers; not documented in `README.md`.
5. **Social Crawler Open Graph Function:** `client/api/share.ts` and `client/vercel.json` implement a Vercel Serverless Function (`/api/share`) for dynamic Open Graph meta tags on `?product=<id>`; not documented in `README.md`.
6. **Checkout Fields:** `README.md` mentions shipping address/city/zip, whereas `client/src/components/CheckoutModal.tsx` and `server/src/models/Order.ts` only collect `firstName`, `lastName`, `email`, and `phone` (validated for Ethiopian `09`/`07` 10-digit numbers).
7. **Render Blueprint (`render.yaml`):** Defines only static sites for `client` and `admin` (`yoseph-design-storefront`, `yoseph-design-admin`); it does **not** define the `server` Node.js web service.

---

## 2. Consolidated Technology and Dependency Inventory

**Package Manager:** `npm` v10.9.2 (npm workspaces via root `package-lock.json`)  
**Local Runtime Observed:** Node.js `v22.15.0` (`server/package.json` uses `@types/node: ^22.0.0`, `tsconfig.json` targets `ES2022` with `NodeNext`).

### 2.1 Production & Build Dependencies Across Workspaces

| Category | Package | Declared (`package.json`) | Resolved (`package-lock.json`) | Workspace(s) | Purpose | Status / Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Language** | `typescript` | `~5.8.3` | `5.8.3` | client, admin, server | Static typing & server compilation | Current |
| **Frontend UI** | `react` / `react-dom` | `^19.1.2` | `19.2.4` | client, admin | UI component runtime | Current (React 19) |
| **Routing** | `react-router-dom` | `^7.9.3` | `7.9.3` | client, admin | Client-side SPA routing | **Audit High** (`react-router` <=7.18.4) |
| **State Mgmt** | `zustand` | `^5.0.11` | `5.0.11` | client, admin | Persisted auth stores & admin state | Current |
| **Styling** | `tailwindcss` / `@tailwindcss/vite` | `^4.1.14` | `4.1.14` | client, admin | Tailwind CSS v4 utility engine | Current |
| **Styling Utils** | `clsx`, `tailwind-merge`, `class-variance-authority`, `tailwindcss-animate` | `^2.1.1`, `^3.5.0`, `^0.7.1`, `^1.0.7` | — | client, admin | Conditional classes & variants | Current |
| **UI Primitives** | `@radix-ui/react-*` | `^1.1.x` – `^2.2.x` | Various | client (6), admin (27) | Accessible dialogs, menus, selects, etc. | Current |
| **Animation** | `framer-motion` | `^12.35.2` | `12.35.2` | client, admin | Page/modal/timeline animations | Current |
| **Icons** | `lucide-react` | `^0.577.0` | `0.577.0` | client, admin | UI iconography | Current |
| **Social Icons** | `react-icons` | `^5.5.0` | `5.6.0` | client | Brand icons (TikTok, Telegram, etc.) | Current |
| **Notifications** | `sonner` | `^2.0.7` | `2.0.7` | client, admin | Toast notifications | Current |
| **Forms & Validation** | `react-hook-form`, `@hookform/resolvers`, `zod` | `^7.63.0`, `^5.2.2`, `^4.1.11` | `7.63.0`, `5.2.2`, `4.1.11` | admin | Admin product & studio forms (`zod/v3` import) | **Audit High** (`zod <4.6.6`) |
| **Admin UI Extras** | `recharts`, `date-fns`, `cmdk`, `embla-carousel-react`, `input-otp`, `next-themes`, `react-day-picker`, `react-resizable-panels`, `vaul` | Various | `recharts@2.15.4`, etc. | admin | Charts (`pages/admin` legacy), date formatting, shadcn/ui components | `recharts` unused in active routes |
| **Backend Framework** | `express` | `^4.21.0` | `4.22.1` | server | HTTP REST API server | **Audit High/Crit** via `body-parser`, `path-to-regexp`, `proxy-addr`, `qs` |
| **CORS** | `cors` | `^2.8.5` | `2.8.6` | server | Cross-Origin Resource Sharing middleware | Current |
| **Env Config** | `dotenv` | `^17.3.1` | `17.3.1` | server | Loads `server/.env` | Current |
| **Database ODM** | `mongoose` (`mongodb` driver) | `^9.3.3` | `9.3.3` (`mongodb@7.1.1`) | server | MongoDB Atlas connection & schemas | **Audit Critical** (`mongodb <7.8.0` via `mongoose <=9.12.1`) |
| **File Uploads** | `multer` | `^2.1.1` | `2.1.1` | server | Multipart `memoryStorage` parsing | **Audit High** (6 DoS/bypass CVEs in `<=2.4.0`) |
| **Cloud Storage SDK** | `cloudinary` | `^2.9.0` | `2.9.0` | server | Image, PDF, and 3D model upload streams | Current |
| **Email Service** | `resend` | `^4.8.0` | `4.8.0` | server | New-product newsletter notifications | Current |
| **Build Tools** | `vite`, `@vitejs/plugin-react`, `vite-plugin-checker` | `^5.4.11`, `^5.0.3`, `^0.10.3` | `5.4.20`, `—`, `0.10.3` | client, admin | Vite bundler + TS typechecker | **Audit Moderate** (`vite <=6.4.3` via `esbuild <=0.24.2`) |
| **Dev Tools** | `tsx`, `concurrently` | `^4.19.0`, `^9.2.1` | `4.21.0`, `9.2.1` | server, root | TS execution/watch & parallel scripts | **Audit Critical** (`concurrently` via `shell-quote`), **Mod** (`tsx` via `esbuild`) |

> [!WARNING]
> `npm audit` (full workspace) reports **31 vulnerabilities (1 low, 5 moderate, 18 high, 7 critical)**. `npm audit --omit=dev` (runtime dependencies) reports **18 vulnerabilities (2 moderate, 12 high, 4 critical)**, notably affecting `mongodb` (via `mongoose`), `multer`, `body-parser`, `path-to-regexp`, `proxy-addr`, `react-router-dom`, and `zod`. See `SECURITY_AND_PRODUCTION_AUDIT.md` for details.

---

## 3. Independent Codebase Analysis

### 3.1 Public Storefront (`client/`)

- **Framework & Languages:** React `19.2.4`, TypeScript `5.8.3` (`"strict": false` in `client/tsconfig.app.json`), Vite `5.4.20`, Tailwind CSS `4.1.14`.
- **Directory Structure:**
  - `client/api/share.ts`: Vercel Serverless Function serving Open Graph HTML to link-preview crawlers.
  - `client/public/`: Static `favicon.png` (65 KB); the unused sample PDF has been removed.
  - `client/src/assets/`: `yoseph.webp` (about 181 KB), `logo-profile.png` (29 KB), and `yoseph-logo.png` (16.5 KB); the unused video has been removed.
  - `client/src/components/`: Layout, catalog, modals, search, and `ui/` primitives.
  - `client/src/context/`: `ShopContext.tsx`, `CartContext.tsx`, `StudioContext.tsx`, `StudioCategoryContext.tsx`.
  - `client/src/store/`: `clientAuthStore.ts` (active) and `cartStore.ts` (unused stub).
  - `client/src/pages/`: `HomePage`, `StudioPage`, `ContactPage`, `AboutPage`, `ModelAccessPage`, `PrivacyPolicyPage`, `TermsOfServicePage`.
- **Routing (`client/src/App.tsx`):** Uses `BrowserRouter` with `MainLayout` wrapping:
  - `/` (`HomePage` — query params `?category=<CAT>` and `?product=<id>`)
  - `/studio` (`StudioPage`)
  - `/contact` (`ContactPage`)
  - `/about` (`AboutPage`)
  - `/privacy-policy` (`PrivacyPolicyPage`)
  - `/terms` (`TermsOfServicePage`)
  - `/3d-access` (`ModelAccessPage` — `?mode=login|register`)
  - `*` (redirects to `/`)
- **API Integrations:** All requests use native `fetch` against `API_URL` (`client/src/config.ts`, defaulting to `http://localhost:4000`):
  - `GET /api/products` (`ShopContext`)
  - `GET /api/studio-models` (`StudioContext`, falls back to static `STUDIO_MODELS` on failure)
  - `POST /api/orders` (`ShopContext`, attaches `Bearer` client token if signed in)
  - `POST /api/contact` (`ContactPage`)
  - `POST /api/newsletter` (`Footer`)
  - `POST /api/client/auth/login`, `POST /api/client/auth/register` (`clientAuthStore`)
  - `GET /api/models/:productId/download?format=<FMT>` (`Product3DModal`)
- **Authentication:** Optional for browsing; required only when clicking "3D" on a product card (`ProductGrid.tsx`) to open `Product3DModal` and request a download. Credentials are persisted in `localStorage` under `client-auth-storage` via Zustand `persist`.
- **Product Display & Search:**
  - `ProductGrid.tsx` filters in-memory by `?category=` (`LIVING`, `BEDROOM`, `DINING`, `OFFICE`, `OUTDOOR`, `DECOR`, or `3D_MODEL` for products with `modelFiles.length > 0`).
  - `Header.tsx` provides real-time client-side search (max 6 dropdown results) supporting name, category, description, price strings, `"under N"`/`"below N"`, `"above N"`/`"over N"`, and `"3d"`/`"model file"` queries (or studio models on `/studio`).
- **Shopping Cart & Checkout:**
  - `CartContext.tsx` manages in-memory React state (not persisted across page reloads; `cartStore.ts` is an unused Zustand draft). Note: `MainLayout.tsx` wraps `<CartProvider>` a second time inside `App.tsx`'s `<CartProvider>`, creating an inner provider that shadows the outer one.
  - `CheckoutModal.tsx` collects First Name, Last Name, Email, and Ethiopian Phone (`^(09|07)\d{8}$`), posts order items + total to `/api/orders`, shows a toast claiming *"A confirmation email has been sent to you"* (no order confirmation email is actually implemented in the backend), and clears the cart.
- **Image Loading & Optimization:**
  - Seed/default product images are hosted on Google Cloud Storage (`https://storage.googleapis.com/dala-prod-public-storage/...`). Admin-uploaded images come from Cloudinary (`w_1200,h_1200,c_limit,q_auto:good,f_auto`).
  - Product and studio cards use lazy loading, asynchronous decoding, intrinsic dimensions, and responsive Cloudinary delivery transforms through `cldImage`; modal images request 1200 px. The hero remains eager-loaded.
  - Eight unique product/studio seed and fallback images still point to `storage.googleapis.com/dala-prod-public-storage`. Review with `npm run migrate-seed-images -w server`, then migrate the matching database records with `-- --apply`.
  - Desktop hover-follow zoom (`ZOOM_SCALE = 1.8`) implemented via CSS `transform` in `ProductCard.tsx` and `StudioModelCard.tsx`.
- **SEO Implementation:**
  - Static defaults in `client/index.html`.
  - Dynamic client-side `<title>`, `og:*`, `twitter:*`, and `product:price:*` meta tag updates in `ProductShareMeta.tsx` when `?product=<id>` is present.
  - Server-side social link-preview rendering via `client/vercel.json` + `client/api/share.ts`: intercepts requests to `^/$` when `?product=` is present and `User-Agent` matches a crawler regex, fetches product data from `VITE_API_URL`/`API_URL`, rewrites Cloudinary URLs to `f_jpg,q_auto:good,w_1200,c_limit` for Telegram/LinkedIn/WhatsApp compatibility, and returns static HTML with Open Graph tags.
- **Build & Production Config:** `tsc -b && vite build` outputs to `client/dist` (~3.71 MB). `client/vercel.json` handles `/api/share` routing and SPA fallback `/(?!api/).* -> /index.html`.

---

### 3.2 Admin Dashboard (`admin/`)

- **Framework & Languages:** React `19.2.4`, TypeScript `5.8.3` (`"strict": false`), Vite `5.4.20`, Tailwind CSS `4.1.14`.
- **Project Structure & Unused Files:**
  - Active views reside in `admin/src/components/admin/` and are routed from `admin/src/App.tsx`.
  - `admin/src/pages/admin/` (`AdminDashboard.tsx`, `AdminOrders.tsx`, `AdminProducts.tsx`) and `admin/src/data/mockOrders.ts` are legacy template files excluded from TypeScript compilation (`"exclude": ["src/pages"]` in `admin/tsconfig.app.json`) and not routed in `App.tsx`.
- **Dashboard Modules (`admin/src/App.tsx`):**
  1. `AdminLogin` (`/login`)
  2. `DashboardHome` (`/dashboard`): Revenue, order count, product count, newsletter subscriber count, MoM comparison, last 5 orders, Store Insights panel.
  3. `ProductManagement` + `ProductForm` (`/dashboard/products`): Searchable table + create/edit modal (Zod + React Hook Form), main image + up to 4 additional gallery images via URL or Cloudinary upload. (Note: "Filter" button in `ProductManagement.tsx` has no click handler.)
  4. `ModelManagement` (`/dashboard/models`): Attach/remove 3D formats (`RVT`, `FBX`, `OBJ`, `SKP`, `3DS`, `DWG`) per product via URL or drag-and-drop binary upload (`POST /api/upload-model-file/:format`), plus bulk clear.
  5. `ClientAccessManagement` (`/dashboard/client-access`): Master-detail view of registered `ClientUser` accounts, their confirmed-purchased models, and Grant/Revoke access toggles (`ClientModelAccess`).
  6. `StudioManagement` + `StudioModelForm` (`/dashboard/studio`): CRUD for studio portfolio posts (`Logo Design`, `Branding`, `Architectural`, `Product`), thumbnail upload/URL, PDF upload/URL, featured toggle.
  7. `OrderManagement` (`/dashboard/orders`): Search by ID or customer email, filter by status (`all`, `pending`, `processed`, `shipped`, `delivered`), update status dropdown, order details modal.
  8. `SubscribersManagement` (`/dashboard/subscribers`): Search, select/bulk-unsubscribe, copy emails to clipboard, CSV export (`newsletter-subscribers-YYYY-MM-DD.csv`).
  9. `ContactManagement` (`/dashboard/messages`): Search, filter (`all`, `new`, `read`, `archived`), update status, delete, detail modal with `mailto:` / `tel:` links.
  10. `SettingsManagement` (`/dashboard/settings`): Update admin email, change password (with current password verification), view live connected service status (MongoDB, Cloudinary, AbstractAPI).
- **Authentication & Authorization:**
  - `adminAuthStore.ts` posts to `POST /api/auth/login` and persists `{ user, token, isAuthenticated }` to `localStorage` (`admin-auth-storage`).
  - `ProtectedRoute.tsx` checks `isAuthenticated` boolean locally; `App.tsx` validates the token on mount by calling `GET /api/orders` and calling `logout()` on HTTP 401.
- **File & Image Uploads:** Multipart `FormData` with `Authorization: Bearer <token>` to `/api/upload` (images <= 10 MB), `/api/upload-pdf` (PDFs <= 25 MB), and `/api/upload-model-file/:format` (3D files <= 100 MB).
- **Build & Production Config:** `tsc -b && vite build` outputs to `admin/dist` (~928 KB). `admin/vercel.json` rewrites `/((?!api/).*)` to `/index.html`.

---

### 3.3 Backend API (`server/`)

- **Runtime & Framework:** Node.js (`v22.15.0` local, ES Modules `"type": "module"`), Express `4.22.1`, TypeScript `5.8.3` (`target: ES2022`, `module: NodeNext`).
- **Directory Structure:**
  - `server/src/index.ts` (1,309 lines): Monolithic Express entrypoint containing middleware, auth helpers, Multer config, Cloudinary upload streams, Resend & AbstractAPI integrations, and all route handlers.
  - `server/src/db.ts`: Mongoose connection helper (`connectDB`).
  - `server/src/store.ts` (353 lines): Data access functions and `getDashboardStats()` aggregation.
  - `server/src/seed.ts`: Standalone CLI seed script (`npm run seed -w server`).
  - `server/src/models/`: 8 Mongoose schemas (`AdminSettings`, `ClientUser`, `ClientModelAccess`, `Product`, `StudioModel`, `Order`, `ContactMessage`, `Newsletter`).
  - `server/src/data/`: Static seed arrays (`products.ts`, `studioModels.ts`).

#### Complete API Endpoints Inventory (`server/src/index.ts`)

| Method & Path | Auth | Purpose |
| :--- | :--- | :--- |
| `POST /api/auth/login` | Public | Admin login; auto-bootstraps default admin if none exists; returns single in-memory cached token |
| `POST /api/client/auth/register` | Public | Register client account (`email`, `password >= 6`); returns signed 30-day client token |
| `POST /api/client/auth/login` | Public | Client login; returns signed 30-day client token |
| `GET /api/client/auth/me` | `requireClient` | Returns authenticated client user profile |
| `GET /api/settings/profile` | `requireAdmin` | Returns current admin email |
| `PUT /api/settings/profile` | `requireAdmin` | Updates admin email in MongoDB |
| `PUT /api/settings/password` | `requireAdmin` | Verifies current password, updates scrypt hash, rotates `_cachedToken` |
| `GET /api/settings/services` | `requireAdmin` | Reports configuration status for MongoDB, Cloudinary, AbstractAPI |
| `POST /api/upload` | `requireAdmin` | Uploads image (`<=10 MB`) to Cloudinary `yoseph-design/products` |
| `POST /api/upload-pdf` | `requireAdmin` | Uploads PDF (`<=25 MB`) to Cloudinary raw `yoseph-design/studio-pdfs` |
| `POST /api/upload-model-file/:format` | `requireAdmin` | Uploads 3D model (`<=100 MB`, `.rvt/.fbx/.obj/.skp/.3ds/.dwg`) to Cloudinary raw `yoseph-design/model-files` |
| `GET /api/products` | Public | Lists all products sorted by `createdAt` desc |
| `GET /api/products/:id` | Public | Fetches single product by MongoDB `_id` |
| `POST /api/products` | `requireAdmin` | Creates product and triggers fire-and-forget Resend subscriber notifications |
| `PUT /api/products/:id` | `requireAdmin` | Updates product fields |
| `DELETE /api/products/:id` | `requireAdmin` | Deletes product |
| `GET /api/orders` | `requireAdmin` | Lists all orders sorted by `createdAt` desc |
| `POST /api/orders` | Public (optional client token) | Creates order (attaches `userId` if valid client Bearer token provided) |
| `PUT /api/orders/:id/status` | `requireAdmin` | Updates order status by `orderId` (`ORD-XXXXX`) |
| `GET /api/admin/client-access/users` | `requireAdmin` | Lists registered clients, their confirmed purchased models, and granted model IDs |
| `PUT /api/admin/client-access/users/:userId/models/:productId` | `requireAdmin` | Grants or revokes 3D download access (requires confirmed `processed`/`shipped`/`delivered` order) |
| `GET /api/models/:productId/download` | `requireClient` | Verifies paid order + `ClientModelAccess` grant, returns Cloudinary URL for `?format=` |
| `POST /api/contact` | Public | 3-layer email validation + stores contact message |
| `GET /api/contact-messages` | `requireAdmin` | Lists all contact messages |
| `PATCH /api/contact-messages/:id` | `requireAdmin` | Updates message status (`new`, `read`, `archived`) |
| `DELETE /api/contact-messages/:id` | `requireAdmin` | Deletes contact message |
| `GET /api/dashboard-stats` | `requireAdmin` | Computes MoM revenue/orders, product/newsletter counts, status & category breakdowns |
| `POST /api/newsletter` | Public | Validates email (syntax + MX + AbstractAPI) and upserts subscriber |
| `GET /api/newsletter` | `requireAdmin` | Lists subscribers |
| `DELETE /api/newsletter/:id` | `requireAdmin` | Deletes single subscriber |
| `POST /api/newsletter/bulk-delete` | `requireAdmin` | Deletes multiple subscribers by `_id` array |
| `GET /api/studio-models` | Public | Lists all studio portfolio items |
| `GET /api/studio-models/:id` | Public | Fetches single studio item by `_id` |
| `POST /api/studio-models` | `requireAdmin` | Creates studio portfolio item |
| `PUT /api/studio-models/:id` | `requireAdmin` | Updates studio portfolio item |
| `DELETE /api/studio-models/:id` | `requireAdmin` | Deletes studio portfolio item |

- **Verified Feature Status:**
  - **Payment Integration:** **Not implemented.** Orders are created as `"pending"` without payment gateway integration (no Stripe, Chapa, Telebirr, or PayPal). Admin manually marks orders `"processed"`, `"shipped"`, or `"delivered"`.
  - **Background Jobs / Cron:** **None.** `notifySubscribersAboutProduct` runs asynchronously via `void` inside the `POST /api/products` handler (batched in groups of 25).
  - **Error Handling & Logging:** Per-route `try/catch` returning `res.status(500).json({ error: err.message })`; `console.log`/`console.error` only. No centralized Express error handler (Multer errors fall through to default HTML response) and no structured logger.
  - **Security Middleware:** Only `cors({ origin: true })` and `express.json()`. No `helmet`, no `express-rate-limit`, no CSRF middleware (stateless Bearer headers).
  - **API Documentation:** None (no OpenAPI/Swagger).

---

## 4. Application Architecture and Communication

```mermaid
flowchart LR
    subgraph Users["End Users & Crawlers"]
        Visitor["Storefront Visitor / Client"]
        AdminUser["Administrator"]
        Crawler["Social Crawler (Telegram, WhatsApp, FB)"]
    end

    subgraph Frontend["Frontend Hosting (Vercel)"]
        ClientSPA["Storefront SPA (client/dist)"]
        ShareFn["Vercel Serverless /api/share (client/api/share.ts)"]
        AdminSPA["Admin SPA (admin/dist)"]
    end

    subgraph Backend["Backend Hosting (Render)"]
        ExpressAPI["Express API (server/dist/index.js)"]
    end

    subgraph External["External Services"]
        Mongo["MongoDB Atlas (Mongoose 9)"]
        Cloudinary["Cloudinary (Images, PDFs, 3D Raw Files)"]
        Resend["Resend API (Transactional Emails)"]
        Abstract["AbstractAPI (Email Reputation)"]
        DNS["Public DNS (MX Lookup)"]
        GCS["Google Cloud Storage (Static Seed Images)"]
        GDocs["Google Docs Viewer (Remote PDF Embed)"]
    end

    Visitor -->|"HTTPS"| ClientSPA
    Crawler -->|"HTTPS /?product=id"| ShareFn
    ShareFn -->|"GET /api/products/:id"| ExpressAPI
    AdminUser -->|"HTTPS"| AdminSPA

    ClientSPA -->|"REST JSON + Bearer client-*"| ExpressAPI
    AdminSPA -->|"REST JSON / Multipart + Bearer admin-*"| ExpressAPI

    ExpressAPI -->|"TLS / SRV (27017)"| Mongo
    ExpressAPI -->|"HTTPS Upload Stream"| Cloudinary
    ExpressAPI -->|"HTTPS"| Resend
    ExpressAPI -->|"HTTPS"| Abstract
    ExpressAPI -->|"DNS MX Query"| DNS

    ClientSPA -->|"HTTPS Direct Image/PDF/3D Fetch"| Cloudinary
    ClientSPA -->|"HTTPS Static Assets"| GCS
    ClientSPA -->|"HTTPS iframe"| GDocs
```

### Key Communication Paths
1. **Storefront -> Backend:** `VITE_API_URL` compiled into `client/dist` at build time (`client/src/config.ts`). Uses `fetch` with JSON payloads; client 3D endpoints attach `Authorization: Bearer client-...` from `localStorage`.
2. **Admin -> Backend:** `VITE_API_URL` compiled into `admin/dist` (`admin/src/config.ts`). Uses `fetch` with JSON or `multipart/form-data`; protected routes attach `Authorization: Bearer admin-...`.
3. **Authentication Mechanisms:**
   - **Admin Auth:** Passwords hashed with `crypto.scryptSync` + 32-byte random hex salt. Login generates an HMAC-SHA256 string (`admin-<hex>`) and stores it in a **single in-memory variable** (`_cachedToken`). Verification checks `token === _cachedToken` only—stateful to a single Node.js process.
   - **Client Auth:** Passwords hashed with `scryptSync` + 32-byte salt. Login/register issues a **stateless signed token** (`client-<base64url_payload>.<hmac_sha256_hex>`) valid for 30 days (`exp`), verified via `crypto.timingSafeEqual`.
4. **MongoDB Atlas Connection:** `connectDB()` (`server/src/db.ts`) runs `mongoose.connect(process.env.MONGODB_URI)` before `app.listen(PORT)`. If connection fails, the process exits (`process.exit(1)`).
5. **File Upload & Retrieval:** Admin uploads file -> Multer buffers file in RAM (`memoryStorage`) -> Backend streams buffer to Cloudinary (`cloudinary.uploader.upload_stream`) -> Backend returns `result.secure_url` -> Admin saves URL into `Product` or `StudioModel` document -> Storefront renders image/PDF/3D link directly from `res.cloudinary.com`.
6. **CORS:** Backend sets `app.use(cors({ origin: true }))`, reflecting any requesting `Origin` header.

---

## 5. Database and File Storage Analysis

### 5.1 MongoDB Database Architecture

Defined in `server/src/models/`:

| Collection (Mongoose Model) | Key Fields | Indexes & Constraints | Relationships / References |
| :--- | :--- | :--- | :--- |
| `adminsettings` (`AdminSettings`) | `email`, `passwordHash`, `passwordSalt`, timestamps | `email` trimmed/lowercased; no unique index (singleton accessed via `findOne()`) | Standalone |
| `clientusers` (`ClientUser`) | `email`, `passwordHash`, `passwordSalt`, timestamps | `unique: true, index: true` on `email` | Referenced as string `userId` (`String(user.id)`) in `Order` and `ClientModelAccess` |
| `clientmodelaccesses` (`ClientModelAccess`) | `userId`, `productId`, `grantedBy`, timestamps | `index: true` on `userId` and `productId`; compound unique index `{ userId: 1, productId: 1 }` | Links `ClientUser.id` and `Product.id` as strings |
| `products` (`Product`) | `name`, `description`, `price`, `category`, `image`, `images[]`, `featured`, `modelFiles[{ format, url }]`, timestamps | None beyond `_id` | Embedded subdocuments for `modelFiles`; referenced by string ID in `Order.items[].id` and `ClientModelAccess.productId` |
| `studiomodels` (`StudioModel`) | `name`, `description`, `price?`, `format?` (enum), `category`, `image`, `featured`, `pdfUrl?`, timestamps | None beyond `_id`; `format` enum: `RVT, FBX, OBJ, SKP, 3DS, DWG` | Standalone |
| `orders` (`Order`) | `orderId` (`ORD-XXXXX`), `date` (ISO string), `status` (enum), `userId?`, `items[]`, `total`, `customer{firstName,lastName,email,phone}`, timestamps | `unique: true` on `orderId`; `status` enum: `pending, processed, shipped, delivered, cancelled` | Snapshots product fields in `items[]`; stores string `userId` without `ObjectId` ref |
| `contactmessages` (`ContactMessage`) | `name` (<=200), `email` (<=320), `phone` (<=30), `category` (<=120), `message` (<=8000), `status` (enum), timestamps | None beyond `_id`; `status` enum: `new, read, archived` | Standalone |
| `newsletters` (`Newsletter`) | `email`, timestamps | `unique: true, lowercase: true, trim: true` on `email` | Standalone |

- **Schema & Query Observations:**
  - `Order.toJSON` maps `ret.id = ret.orderId` (e.g., `ORD-XXXXX`), whereas all other models map `ret.id = ret._id.toString()`.
  - No Mongoose `Schema.Types.ObjectId` references or `.populate()` calls are used; joins in `/api/admin/client-access/users` are performed in application memory via `Map`.
  - No indexes exist on `Order.userId`, `Order.status`, `Order.createdAt`, or `Product.category` (queries currently perform collection scans for small datasets).
  - **Data Size Considerations:** Text/JSON documents are very small (typically `<2–5 KB` per document) because binary files (images, PDFs, 3D models) are stored externally on Cloudinary or Google Cloud Storage.
  - **Backup Considerations:** Relying on external MongoDB Atlas requires Atlas automated snapshots or scheduled `mongodump` exports; no backup script exists in the repository.

### 5.2 Cloudinary File Storage Analysis

| Upload Endpoint | Field Name | Max Size | Filter Rule | Cloudinary Folder | Resource Type | Transformations |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `POST /api/upload` | `image` | 10 MB | `mimetype.startsWith("image/")` | `yoseph-design/products` | `image` | `width: 1200, height: 1200, crop: "limit"`, `quality: "auto:good"`, `fetch_format: "auto"` |
| `POST /api/upload-pdf` | `pdf` | 25 MB | `mimetype === "application/pdf"` | `yoseph-design/studio-pdfs` | `raw` | None |
| `POST /api/upload-model-file/:format` | `file` | 100 MB | Extension matches `.rvt/.fbx/.obj/.skp/.3ds/.dwg` | `yoseph-design/model-files` | `raw` | None (`public_id: ${format}-${Date.now()}-${baseName}`) |

- **Cloudinary-Specific Coupling in Frontend Code:**
  1. `client/src/components/StudioModelDetail.tsx:11-19` rewrites `https://res.cloudinary.com/.../raw/upload/v...` to inject `fl_attachment:false/` so PDFs open inline instead of forcing download.
  2. `client/api/share.ts:137-149` rewrites `https://res.cloudinary.com/.../image/upload/...` to inject `f_jpg,q_auto:good,w_1200,c_limit/` and replaces `.webp`/`.avif` extensions with `.jpg` for social crawlers.
  3. **Direct Public Delivery:** All uploaded assets—including paid 3D models—are stored with public `secure_url` links without signed URL expiration or authenticated delivery.
- **Requirements to Replace Cloudinary:**
  - Replace `cloudinary.uploader.upload_stream` in `server/src/index.ts` with target storage SDK (e.g., AWS S3 / Cloudflare R2 / local disk + Nginx).
  - Implement server-side image resizing/optimization (e.g., `sharp`) to replicate `w_1200,h_1200,c_limit,q_auto:good,f_auto` and crawler JPEG conversion.
  - Set `Content-Disposition: inline` and `Content-Type: application/pdf` on PDF uploads instead of relying on Cloudinary's `fl_attachment:false`.
  - Generate pre-signed expiring URLs (or authenticated proxy streaming) for 3D model downloads, and migrate existing `res.cloudinary.com` URLs stored in MongoDB `products` and `studiomodels` collections.
