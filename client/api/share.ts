type ShareRequest = {
  headers: Record<string, string | string[] | undefined>;
  query?: { product?: string | string[] };
  url?: string;
};

type ShareResponse = {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => ShareResponse;
  send: (body: string) => void;
};

type ShareProduct = {
  id: string;
  name: string;
  description: string;
  image: string;
  price?: number;
};

const FALLBACK_PRODUCTS: ShareProduct[] = [
  {
    id: "1",
    name: "Iconic Lounge Chair",
    description:
      "A timeless architectural masterpiece combining premium leather and molded plywood.",
    price: 4500,
    image:
      "https://storage.googleapis.com/dala-prod-public-storage/generated-images/f579f73a-3c76-43af-9367-4cbdb65814c1/designer-chair-787ad4f8-1773311416522.webp",
  },
  {
    id: "2",
    name: "Bauhaus Desk Lamp",
    description:
      "Minimalist geometric desk lamp with chrome finish, inspired by the Bauhaus school.",
    price: 320,
    image:
      "https://storage.googleapis.com/dala-prod-public-storage/generated-images/f579f73a-3c76-43af-9367-4cbdb65814c1/bauhaus-lamp-1a3865cb-1773311415753.webp",
  },
  {
    id: "3",
    name: "Brutalist Concrete Table",
    description:
      "Solid concrete coffee table with clean, bold edges for a modern architectural statement.",
    price: 1200,
    image:
      "https://storage.googleapis.com/dala-prod-public-storage/generated-images/f579f73a-3c76-43af-9367-4cbdb65814c1/concrete-table-product-9b155b2f-1773311416427.webp",
  },
  {
    id: "4",
    name: "Modular Oak Bookshelf",
    description:
      "Customizable shelving unit made from premium oak, designed for minimalist interiors.",
    price: 2100,
    image:
      "https://storage.googleapis.com/dala-prod-public-storage/generated-images/f579f73a-3c76-43af-9367-4cbdb65814c1/modular-bookshelf-a2836606-1773311415557.webp",
  },
  {
    id: "5",
    name: "Deep Green Velvet Sofa",
    description:
      "Luxurious architectural sofa with clean lines and deep green velvet upholstery.",
    price: 3800,
    image:
      "https://storage.googleapis.com/dala-prod-public-storage/generated-images/f579f73a-3c76-43af-9367-4cbdb65814c1/modern-sofa-product-486d0e4b-1773311416830.webp",
  },
  {
    id: "6",
    name: "Wireframe Stools (Set of 2)",
    description:
      "Lightweight yet strong architectural stools with a matte black wireframe design.",
    price: 580,
    image:
      "https://storage.googleapis.com/dala-prod-public-storage/generated-images/f579f73a-3c76-43af-9367-4cbdb65814c1/architectural-stools-21cd874c-1773311415213.webp",
  },
  {
    id: "7",
    name: "Geometric Vase Collection",
    description:
      "A set of three ceramic vases featuring unique architectural shapes and neutral tones.",
    price: 240,
    image:
      "https://storage.googleapis.com/dala-prod-public-storage/generated-images/f579f73a-3c76-43af-9367-4cbdb65814c1/ceramic-vases-9752db5d-1773311416973.webp",
  },
];

const SITE_NAME = "Yoseph Design";
const DEFAULT_DESCRIPTION =
  "Architectural furniture and 3D design studio. Explore timeless furniture, lighting, and bespoke interior pieces by Yoseph Design.";

const CRAWLER_UA_REGEX =
  /(bot|crawl|spider|slurp|facebookexternalhit|facebot|meta-externalagent|whatsapp|telegram|twitter|linkedin|discord|slack|pinterest|applebot|embedly|quora|outbrain|vkshare|w3c_validator|skypeuripreview|bitly|flipboard|reddit|google-inspectiontool|bingpreview|preview|bytespider|mastodon|bluesky|opengraph|metatags|iframely|unfurl|linkpreview|curl|wget)/i;

function getHeaderValue(
  headers: Record<string, string | string[] | undefined>,
  name: string,
): string {
  const raw = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(raw)) return raw[0] ?? "";
  return raw ?? "";
}

function getOrigin(req: ShareRequest): string {
  const env = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process?.env;
  const siteUrl = env?.SITE_URL?.trim().replace(/\/+$/, "");
  if (siteUrl) return siteUrl;

  const protocol = getHeaderValue(req.headers, "x-forwarded-proto") || "https";
  const host =
    getHeaderValue(req.headers, "x-forwarded-host") ||
    getHeaderValue(req.headers, "host") ||
    "yosephdesign.com";
  return `${protocol}://${host}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function toAbsoluteUrl(rawUrl: string, origin: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  try {
    return new URL(trimmed, `${origin.replace(/\/$/, "")}/`).toString();
  } catch {
    return "";
  }
}

/**
 * Telegram and LinkedIn link preview crawlers have poor/no support for WebP/AVIF
 * in og:image, and WhatsApp drops images over 600 KB. For Cloudinary URLs, request
 * a JPEG transformation so social crawlers reliably render the product preview.
 */
function toCrawlerFriendlyImageUrl(absoluteUrl: string): string {
  const match = absoluteUrl.match(
    /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/i,
  );
  if (!match) return absoluteUrl;

  const [, prefix, rest] = match;
  const normalizedRest = rest.replace(/\.(webp|avif)(\?.*)?$/i, ".jpg$2");
  if (/^f_jpg\b/i.test(normalizedRest)) {
    return `${prefix}${normalizedRest}`;
  }
  return `${prefix}f_jpg,q_auto:good,w_1200,c_limit/${normalizedRest}`;
}

function toShareProduct(item: Record<string, unknown>): ShareProduct | null {
  const id = String(item.id || "").trim();
  const name = String(item.name || "").trim();
  if (!id || !name) return null;

  const description = String(item.description || "").trim();
  const image = String(item.image || "").trim();
  const rawPrice = item.price;
  const price =
    typeof rawPrice === "number" && Number.isFinite(rawPrice)
      ? rawPrice
      : undefined;

  return { id, name, description, image, price };
}

async function fetchWithTimeout(
  url: string,
  timeoutMs = 8000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function getProductFromApi(
  productId: string,
): Promise<ShareProduct | null> {
  const env = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process?.env;
  const apiBase = (env?.VITE_API_URL || env?.API_URL || "")
    .trim()
    .replace(/\/$/, "");
  if (!apiBase || !productId) return null;

  try {
    const singleRes = await fetchWithTimeout(
      `${apiBase}/api/products/${encodeURIComponent(productId)}`,
    );
    if (singleRes.ok) {
      const data = (await singleRes.json()) as Record<string, unknown>;
      const parsed = toShareProduct(data);
      if (parsed) return parsed;
    }

    // Fallback to list endpoint if single lookup failed (e.g. non-ObjectId string ID)
    if (singleRes.status >= 500 || singleRes.status === 404) {
      const listRes = await fetchWithTimeout(`${apiBase}/api/products`);
      if (!listRes.ok) return null;
      const list = (await listRes.json()) as Array<Record<string, unknown>>;
      const match = list.find((item) => String(item.id) === productId);
      return match ? toShareProduct(match) : null;
    }

    return null;
  } catch {
    return null;
  }
}

function getProductIdFromRequest(req: ShareRequest): string {
  const rawQueryParam = Array.isArray(req.query?.product)
    ? req.query?.product[0]
    : req.query?.product;
  if (typeof rawQueryParam === "string" && rawQueryParam.trim()) {
    return rawQueryParam.trim();
  }

  if (typeof req.url === "string") {
    try {
      const parsed = new URL(req.url, "http://localhost");
      const queryProduct = (parsed.searchParams.get("product") || "").trim();
      if (queryProduct) return queryProduct;

      const pathMatch = parsed.pathname.match(/^\/product\/([^/]+)\/?$/);
      if (pathMatch) return decodeURIComponent(pathMatch[1]).trim();
    } catch {
      return "";
    }
  }

  return "";
}

export default async function handler(req: ShareRequest, res: ShareResponse) {
  const productId = getProductIdFromRequest(req);

  const origin = getOrigin(req);
  const fallbackStatic = productId
    ? FALLBACK_PRODUCTS.find((item) => item.id === productId) ?? null
    : null;
  const product = productId
    ? (await getProductFromApi(productId)) ?? fallbackStatic
    : null;

  const canonicalProductId = product?.id || productId;
  const appUrl = canonicalProductId
    ? `${origin}/product/${encodeURIComponent(canonicalProductId)}`
    : `${origin}/`;

  const userAgent = getHeaderValue(req.headers, "user-agent");
  const isCrawler = CRAWLER_UA_REGEX.test(userAgent);

  // If a human browser navigates directly to /api/share?product=..., redirect immediately.
  if (!isCrawler) {
    res.setHeader("Location", appUrl);
    res.setHeader("Cache-Control", "no-store");
    res.status(302).send("");
    return;
  }

  const fallbackImage = `${origin}/favicon.png`;
  const title = product ? `${product.name} | ${SITE_NAME}` : SITE_NAME;
  const description = product
    ? product.description?.trim() ||
      `Explore ${product.name} at ${SITE_NAME} — architectural furniture and bespoke interior pieces.`
    : DEFAULT_DESCRIPTION;
  const rawAbsoluteImage =
    (product?.image ? toAbsoluteUrl(product.image, origin) : "") ||
    fallbackImage;
  const resolvedImage = toCrawlerFriendlyImageUrl(rawAbsoluteImage);
  const ogType = product ? "product" : "website";
  const ogUrl = appUrl;
  const imageAlt = product ? product.name : SITE_NAME;

  const priceMeta =
    product && typeof product.price === "number"
      ? `\n    <meta property="product:price:amount" content="${escapeHtml(String(product.price))}" />\n    <meta property="product:price:currency" content="ETB" />`
      : "";

  const secureImageMeta = resolvedImage.startsWith("https://")
    ? `\n    <meta property="og:image:secure_url" content="${escapeHtml(resolvedImage)}" />`
    : "";

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=300, s-maxage=300");
  res.setHeader("Vary", "User-Agent");

  res.status(200).send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <link rel="canonical" href="${escapeHtml(ogUrl)}" />
    <meta property="og:type" content="${escapeHtml(ogType)}" />
    <meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:image" content="${escapeHtml(resolvedImage)}" />${secureImageMeta}
    <meta property="og:image:alt" content="${escapeHtml(imageAlt)}" />
    <meta property="og:url" content="${escapeHtml(ogUrl)}" />${priceMeta}
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${escapeHtml(resolvedImage)}" />
    <meta name="twitter:image:alt" content="${escapeHtml(imageAlt)}" />
  </head>
  <body>
    <main>
      <h1>${escapeHtml(product ? product.name : SITE_NAME)}</h1>
      <p>${escapeHtml(description)}</p>
      <img src="${escapeHtml(resolvedImage)}" alt="${escapeHtml(imageAlt)}" />
      <p><a href="${escapeHtml(appUrl)}">View in Yoseph Design</a></p>
    </main>
  </body>
</html>`);
}
