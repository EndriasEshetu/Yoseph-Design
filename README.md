# Yoseph Design

> **Architectural furniture e-commerce & 3D design studio** — A production-ready full-stack monorepo with a public storefront, admin dashboard, and REST API.

**Live:**
https://yosephdesign.vercel.app

---

## Client — Storefront Features

### Home & Product Catalog

- Full-viewport animated hero with CTA scroll to product collection
- Product grid with loading skeletons and empty states
- Category filtering (Living, Bedroom, Dining, Office, Outdoor, 3D Models)
- Indexable product URLs at `/product/:id`; old `?product=<id>` links redirect to the product route
- Serverless Open Graph previews for product links, canonical URLs, JSON-LD, and a generated XML sitemap
- Philosophy/brand section with founder profile

### Product Details

- Modal-based product viewer with image gallery (main + up to 4 images)
- Quantity selector and add-to-cart
- Social sharing (Facebook, LinkedIn, Telegram, TikTok, Email) using canonical product URLs and Open Graph previews
- Desktop hover-follow image zoom effect
- Featured product ribbon badges

### 3D Model Support

- Dedicated 3D model filter in the catalog; public product responses expose formats and `has3D`, not file URLs
- Format selector (RVT, FBX, OBJ, SKP, 3DS, DWG) with descriptions
- Client sign-in and purchase/access-grant checks before download; Cloudinary download links expire after a short period
- Add 3D models to cart

### Studio Portfolio

- Separate studio page with its own category system (Logo Design, Branding, Architectural, Product)
- Studio model grid with detail modals
- Inline PDF viewer for project documents (Google Docs viewer for remote PDFs)
- PDF download and open-in-tab options

### Shopping Cart & Checkout

- Slide-over cart drawer with quantity controls and item removal
- Cart badge count in header
- Checkout modal with customer details, delivery or pickup, city/address/notes, and a payment-method selector
- Supported payment methods: Telebirr, CBE, cash on delivery, and bank transfer; no payment gateway is integrated
- Order totals are calculated from database product prices; the cart persists in localStorage and clears after successful checkout
- Successful orders trigger customer and shop-owner confirmation emails through Resend when configured

### Contact Page

- Contact form with name, email, phone (optional), category selector, and message
- Client-side email validation mirroring provider rules (Gmail, Yahoo, Outlook)
- Contact information display with icons
- Toast notifications for success/error states

### Search

- Global search across products (on home) and studio models (on studio page)
- Price-based search hints ("under N", "above N")
- 3D keyword filtering
- Responsive dropdown results with mobile support

### UI & Design

- Fully responsive (mobile, tablet, desktop)
- Animated background canvas (light waves)
- Framer Motion page transitions and scroll animations
- Newsletter subscription in footer
- Social media links (TikTok, Instagram, YouTube)
- Smooth scroll-to-top on navigation

---

## Admin — Dashboard Features

### Overview Dashboard

- Total revenue, order count, product count, newsletter subscribers
- Month-over-month percentage comparisons
- Recent sales list (last 5 orders)
- Store insights: fulfillment rate, pending percentage, top category, auto-generated summary

### Product Management

- Full CRUD: create, read, update, delete products
- Image upload to Cloudinary (drag-and-drop or URL)
- Up to 4 additional gallery images per product
- Category assignment and featured flag
- Search and table view with thumbnails

### 3D Model Management

- Manage 3D file formats per product (RVT, FBX, OBJ, SKP, 3DS, DWG)
- Upload models directly from the admin browser to Cloudinary using short-lived signed parameters; model assets use authenticated raw delivery
- Badge indicators for available formats
- Bulk clear all 3D files

### Studio Management

- Full CRUD for studio portfolio items
- Image upload (file or URL) to Cloudinary
- PDF upload for project documents (up to 25 MB)
- Category filter pills with counts
- Featured flag

### Order Management

- Order list with search (order ID, customer email)
- Status filter chips (Pending, Processed, Shipped, Delivered)
- Status updates via dropdown
- Detail dialog with customer, delivery, payment, items, and totals
- Update payment status and optional payment reference

### Message Inbox

- Contact form submissions from the storefront
- Search across name, email, phone, category, message
- Status management (New, Read, Archived)
- Detail view dialog with reply-to links
- Delete messages

### Settings

- Change admin login email (triggers re-authentication)
- Change password with current password verification (min 6 characters)
- Connected services status monitor (MongoDB, Cloudinary, AbstractAPI)

### Authentication

- Admin login with database-backed credentials (scrypt password hashing) and token-based sessions
- Separate client registration/login for 3D model access
- Auto-logout on token expiry
- Protected routes

---

## Server — API Features

### Authentication & Security

- Admin credentials stored in MongoDB with scrypt password hashing
- HMAC token generation and validation
- `requireAdmin` middleware for protected endpoints
- Auto-bootstrap default admin on first run

### Media Uploads

- Image and PDF upload endpoints for small files
- Admin-signed browser-to-Cloudinary uploads for large 3D model files; the server does not buffer model files in memory
- Authenticated Cloudinary raw uploads and short-lived signed downloads after purchase and admin grant checks
- Resend order confirmation and shop-owner notification emails (fire-and-forget)

### Email Verification (3-layer)

- Regex format validation
- Provider-specific username rules (Gmail requires 6+ chars, Yahoo 4+, Outlook 3+)
- DNS MX record lookup to verify domain exists
- AbstractAPI Email Reputation check (disposable, undeliverable, low quality score)

### API Endpoints

- `POST /api/auth/login` — Admin authentication
- `POST /api/client/auth/register` and `/api/client/auth/login` — 3D client authentication
- `GET/POST/PUT/DELETE /api/products` — Product catalog CRUD
- `GET/POST/PUT/DELETE /api/studio-models` — Studio portfolio CRUD
- `POST /api/orders` — Public order creation; total is derived from product records
- `GET /api/orders`, `PUT /api/orders/:id/status`, `PUT /api/orders/:id/payment` — Admin order management
- `POST /api/contact` — Public contact form with email verification
- `GET/PATCH/DELETE /api/contact-messages` — Admin message management
- `POST /api/newsletter` — Public newsletter subscription
- `GET /api/newsletter` — Admin subscriber list
- `GET/PUT /api/settings/profile` — Admin email management
- `PUT /api/settings/password` — Admin password change
- `GET /api/settings/services` — Service health check
- `GET /api/dashboard-stats` — Aggregated dashboard analytics
- `POST /api/upload-signature` — Admin-only Cloudinary signed upload parameters
- `POST /api/upload` / `POST /api/upload-pdf` — Bounded image/PDF uploads
- `GET /api/models/:productId/download` — Purchase- and grant-checked 3D download

### SEO and sharing

- `client/api/share.ts` serves crawler-specific Open Graph HTML for product URLs using `SITE_URL` for canonical links.
- `client/api/sitemap.ts` generates `/sitemap.xml` from public static routes and the products API.
- Storefront `robots.txt` allows indexing and references the sitemap. The admin site is `noindex` and disallows crawling.

---

## Tech Stack

| Layer          | Technologies                                                                     |
| -------------- | -------------------------------------------------------------------------------- |
| **Frontend**   | React 19, TypeScript, Vite, Tailwind CSS, Framer Motion, Radix UI, Lucide Icons  |
| **Backend**    | Node.js, Express 4, TypeScript, Mongoose 9                                       |
| **Database**   | MongoDB Atlas                                                                    |
| **Storage**    | Cloudinary (images, PDFs, authenticated 3D models)                               |
| **Auth**       | HMAC tokens, scrypt password hashing                                             |
| **Email**      | Resend transactional email; AbstractAPI Email Reputation and DNS MX verification |
| **Deployment** | Vercel (separate client and admin SPAs/functions), Render (Node API)              |
| **Tooling**    | npm workspaces, ESLint, date-fns, Sonner toasts, Zod validation, React Hook Form |

---

## Project Structure

```
arch_design/
├── client/          # Storefront SPA (React + Vite + Tailwind)
├── server/          # Express REST API (MongoDB + Cloudinary)
├── admin/           # Admin dashboard SPA (React + Vite)
└── package.json     # npm workspaces root
```

---

## Quick Start

```bash
npm install
npm run dev
```

The root is an npm-workspaces monorepo. Use `npm ci` for reproducible installs; deployment build/start details and per-platform environment variables are in [`DEPLOYMENT.md`](DEPLOYMENT.md).

| App        | URL                   |
| ---------- | --------------------- |
| Storefront | http://localhost:3000 |
| Admin      | http://localhost:3001 |
| API        | http://localhost:4000 |

### Scripts

| Command              | Description              |
| -------------------- | ------------------------ |
| `npm run dev`        | Run all apps in parallel |
| `npm run dev:client` | Storefront only          |
| `npm run dev:server` | API only                 |
| `npm run dev:admin`  | Admin dashboard only     |
| `npm run build`      | Build all apps           |

---

## Environment Variables

### Server (`server/.env`)

| Variable                | Description                                 |
| ----------------------- | ------------------------------------------- |
| `MONGODB_URI`           | MongoDB Atlas connection string             |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name                       |
| `CLOUDINARY_API_KEY`    | Cloudinary API key                          |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret                       |
| `ABSTRACTAPI_EMAIL_KEY` | AbstractAPI email validation key (optional) |
| `RESEND_API_KEY` | Resend API key for order emails |
| `RESEND_FROM_EMAIL` | Verified sender for order emails |
| `ORDER_NOTIFY_EMAIL` | Shop-owner order notification recipient |

### Client & Admin (Vercel / build-time)

| Variable       | Description         |
| -------------- | ------------------- |
| `VITE_API_URL` | Server API base URL |
| `VITE_SITE_URL` | Public canonical storefront URL |

The storefront Vercel functions also need `API_URL` and `SITE_URL`. Admin uses `VITE_API_URL` and `VITE_STORE_URL`. The server environment template is [`server/.env.example`](server/.env.example).
