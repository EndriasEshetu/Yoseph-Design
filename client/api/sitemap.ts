type SitemapRequest = {
  headers: Record<string, string | string[] | undefined>;
};

type SitemapResponse = {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => SitemapResponse;
  send: (body: string) => void;
};

const STATIC_ROUTES = [
  "/",
  "/studio",
  "/about",
  "/contact",
  "/privacy-policy",
  "/terms",
  "/3d-access",
];

function getEnvironment(): Record<string, string | undefined> {
  return (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process?.env ?? {};
}

function getHeaderValue(
  headers: SitemapRequest["headers"],
  name: string,
): string {
  const raw = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(raw)) return raw[0] ?? "";
  return raw ?? "";
}

function getSiteUrl(req: SitemapRequest): string {
  const env = getEnvironment();
  const configuredUrl = env.SITE_URL?.trim().replace(/\/+$/, "");
  if (configuredUrl) return configuredUrl;

  const protocol = getHeaderValue(req.headers, "x-forwarded-proto") || "https";
  const host =
    getHeaderValue(req.headers, "x-forwarded-host") ||
    getHeaderValue(req.headers, "host");
  if (!host) throw new Error("SITE_URL or a request host is required");
  return `${protocol}://${host}`.replace(/\/+$/, "");
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

async function getProductIds(): Promise<string[]> {
  const env = getEnvironment();
  const apiBase = (env.API_URL || env.VITE_API_URL || "")
    .trim()
    .replace(/\/+$/, "");
  if (!apiBase) throw new Error("API_URL or VITE_API_URL is required");

  const response = await fetch(`${apiBase}/api/products`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new Error(`Products API returned HTTP ${response.status}`);
  }

  const data: unknown = await response.json();
  if (!Array.isArray(data)) {
    throw new Error("Products API returned an invalid response");
  }

  const ids = data.flatMap((item: unknown) => {
    if (typeof item !== "object" || item === null || !("id" in item)) {
      return [];
    }
    const id = item.id;
    return typeof id === "string" && id.trim() ? [id.trim()] : [];
  });
  return [...new Set(ids)];
}

export default async function handler(
  req: SitemapRequest,
  res: SitemapResponse,
): Promise<void> {
  try {
    const [siteUrl, productIds] = await Promise.all([
      Promise.resolve(getSiteUrl(req)),
      getProductIds(),
    ]);
    const locations = [
      ...STATIC_ROUTES.map((route) => new URL(route, `${siteUrl}/`).toString()),
      ...productIds.map((id) =>
        new URL(`/product/${encodeURIComponent(id)}`, `${siteUrl}/`).toString(),
      ),
    ];
    const uniqueLocations = [...new Set(locations)];
    const urls = uniqueLocations
      .map((location) => `  <url><loc>${escapeXml(location)}</loc></url>`)
      .join("\n");
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`;

    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=300, s-maxage=300");
    res.status(200).send(xml);
  } catch (error) {
    console.error("Failed to generate sitemap:", error);
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.status(502).send("Sitemap generation failed");
  }
}
