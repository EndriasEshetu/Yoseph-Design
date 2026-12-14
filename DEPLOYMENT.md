# Deployment

## 1. Prepare domains and secrets

Choose the public origins for the storefront, admin dashboard, and API. The examples below use `https://yosephdesign.com`, `https://admin.yosephdesign.com`, and `https://api.yosephdesign.com`.

Do not commit real credentials. Use the `.env.example` files as local templates and enter production values in the hosting dashboards.

## 2. Deploy the API to Render

1. Connect the repository to Render and create the service from `render.yaml`.
2. The service builds from the repository root with `npm ci && npm run build -w server`, starts with `npm run start -w server`, and checks `/api/health`.
3. Node is pinned to `22.24.0` by the root `.node-version`.
4. Enter the Render environment variables listed below. Set `NODE_ENV` to `production` and set `ALLOWED_ORIGINS` to the exact comma-separated storefront/admin origins.
5. Deploy and wait for the service health check to pass. Render supplies `PORT` automatically; do not override it.
6. Add the custom API domain in Render if using one, then configure the DNS records Render provides. Wait for TLS to become active.
7. Verify `https://api.yosephdesign.com/api/health` returns `{"ok":true,...}` (or use the generated `*.onrender.com` hostname until the custom domain is ready).

### Render environment variables

Set these in the Render service dashboard; `render.yaml` intentionally contains names only with `sync: false`.

- `MONGODB_URI`
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `ADMIN_TOKEN_SECRET` (at least 32 random characters)
- `CLIENT_TOKEN_SECRET` (long random secret)
- `ALLOWED_ORIGINS` (for example `https://yosephdesign.com,https://www.yosephdesign.com,https://admin.yosephdesign.com`)
- `CLIENT_URL` (storefront origin, for example `https://yosephdesign.com`)
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`
- `RESEND_FROM` (legacy fallback for product announcements; prefer `RESEND_FROM_EMAIL`)
- `ORDER_NOTIFY_EMAIL`
- `ABSTRACTAPI_EMAIL_KEY` (optional)
- `ADMIN_EMAIL` and `ADMIN_PASSWORD` (only needed for non-interactive `npm run create-admin -w server`; remove them after bootstrap)

`PORT` is assigned by Render. `NODE_VERSION` is controlled by `.node-version`, not a dashboard secret.

### MongoDB index updates

The server disables Mongoose `autoIndex` in production so deployments do not trigger index builds automatically at startup. After deploying a schema change that adds or changes indexes, run `npm run create-indexes -w server` once with the production `MONGODB_URI` set. The script calls `createIndexes()` for the server models; unlike `syncIndexes()`, it adds declared indexes without dropping indexes that may be managed separately. Review index build impact and ensure a current backup exists before running it.

## 3. Deploy the storefront to Vercel

1. Create a Vercel project for this repository and set its Root Directory to `client`, so Vercel uses `client/vercel.json` and deploys `client/api/share.ts`.
2. Keep the project connected to the repository's npm workspace/lockfile. Use `npm ci` for installation, `npm run build -w client` for the build, and `dist` as the output directory.
3. Add the storefront environment variables below to the Vercel environments you deploy (Production, Preview, and Development as applicable). Redeploy after changing `VITE_*` values because Vite embeds them at build time.
4. Attach the storefront domain(s) in Vercel and configure the DNS records Vercel provides.

### Storefront Vercel environment variables

- `VITE_API_URL` (public API origin, e.g. `https://api.yosephdesign.com`)
- `VITE_SITE_URL` (canonical storefront origin, e.g. `https://yosephdesign.com`)
- `API_URL` (API origin available to the `/api/share` serverless function)
- `SITE_URL` (canonical storefront origin used by `/api/share` for crawler URLs)

The share function uses the API URL environment variable and `SITE_URL` for its canonical Open Graph URL. Do not rely on a Vercel deployment hostname as the public canonical URL.

## 4. Deploy the admin dashboard to Vercel

1. Create a second Vercel project for the same repository and set its Root Directory to `admin`, so Vercel uses `admin/vercel.json`.
2. Use `npm ci` for installation, `npm run build -w admin` for the build, and `dist` as the output directory.
3. Set the admin environment variables below, attach the admin domain, then deploy.

### Admin Vercel environment variables

- `VITE_API_URL` (same API origin as the storefront)
- `VITE_STORE_URL` (public storefront origin)

## 5. Verify the deployment

- Open `/api/health` and confirm Render reports the service healthy.
- Load the storefront and admin home pages, then directly open nested routes such as `/studio` and `/dashboard/orders`; each should serve the SPA.
- Confirm the client share endpoint returns product-specific metadata and `og:url` uses `SITE_URL`.
- Check response headers on both Vercel deployments for `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, and `Content-Security-Policy`.
- Confirm storefront API requests succeed and the API's CORS allowlist contains every deployed frontend origin.

Both `vercel.json` files allow the Render service hostnames `yoseph-design-api.onrender.com` and `yosephdesign1.onrender.com`, and the custom API hostname `api.yosephdesign.com`, in `connect-src`. If the API uses a different hostname, update both CSP values before deploying the frontends. The storefront CSP also allows the Google Docs viewer frame; the admin CSP does not allow framing.
