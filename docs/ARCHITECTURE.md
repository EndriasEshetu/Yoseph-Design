# Architecture

## Apps and services

- **Storefront** — React/Vite SPA on its own Vercel project.
- **Admin** — React/Vite dashboard on a separate Vercel project. Admin routes are not for public indexing.
- **API** — Express/TypeScript service on Render; stores application data in MongoDB Atlas.
- **Media and integrations** — Cloudinary stores images, PDFs, and authenticated 3D models; Resend sends order emails; AbstractAPI checks email reputation.
- **Operations** — GitHub Actions makes encrypted daily database backups. Backups go to GitHub Artifacts unless optional Cloudflare R2 credentials are configured. The domain registrar and Cloudflare manage domain/DNS.

## Main request flows

```mermaid
flowchart LR
  Visitor --> Store["Vercel: Storefront"]
  Owner --> Admin["Vercel: Admin"]
  Store --> API["Render: Express API"]
  Admin --> API
  StoreFns["Vercel: share and sitemap functions"] --> API
  API --> Atlas["MongoDB Atlas"]
  API --> Cloudinary
  Admin -. signed model upload .-> Cloudinary
  API --> Resend
  API --> AbstractAPI
  Actions["GitHub Actions backup"] --> Atlas
  Actions -. optional encrypted copy .-> R2["Cloudflare R2"]
```

- Storefront and admin send API requests to Render. The API reads/writes Atlas and uses Cloudinary, Resend, or AbstractAPI when needed.
- Admin model uploads go directly from the browser to Cloudinary using short-lived signed parameters from the API; the API stores the model metadata.
- A model download requires client sign-in, a paid order, and an access grant. The API then returns a short-lived Cloudinary URL.
- The storefront's Vercel functions fetch public product data for crawler previews and the sitemap.
