import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useShop } from "../context/ShopContext";
import {
  getProductShareUrl,
  getShareBaseUrl,
  resolveAbsoluteUrl,
} from "../lib/productShare";
import { SITE_NAME } from "../config/site";

const DEFAULT_TITLE = SITE_NAME;
const DEFAULT_DESCRIPTION =
  `Architectural furniture and 3D design studio. Explore timeless furniture, lighting, and bespoke interior pieces by ${SITE_NAME}.`;

function setMetaTag(
  attr: "property" | "name",
  key: string,
  content: string,
) {
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function removeMetaTag(attr: "property" | "name", key: string) {
  const el = document.querySelector(`meta[${attr}="${key}"]`);
  if (el) el.remove();
}

function applyDefaultMeta() {
  const baseUrl = getShareBaseUrl() || (typeof window !== "undefined" ? window.location.origin : "");
  const fallbackImage = baseUrl ? `${baseUrl}/favicon.png` : "/favicon.png";
  const canonicalUrl = baseUrl ? `${baseUrl}/` : "/";

  setMetaTag("property", "og:type", "website");
  setMetaTag("property", "og:site_name", DEFAULT_TITLE);
  setMetaTag("property", "og:title", DEFAULT_TITLE);
  setMetaTag("property", "og:description", DEFAULT_DESCRIPTION);
  setMetaTag("property", "og:image", fallbackImage);
  setMetaTag("property", "og:url", canonicalUrl);

  setMetaTag("name", "twitter:card", "summary_large_image");
  setMetaTag("name", "twitter:title", DEFAULT_TITLE);
  setMetaTag("name", "twitter:description", DEFAULT_DESCRIPTION);
  setMetaTag("name", "twitter:image", fallbackImage);

  removeMetaTag("property", "product:price:amount");
  removeMetaTag("property", "product:price:currency");
}

export function ProductShareMeta() {
  const { pathname } = useLocation();
  const pathMatch = pathname.match(/^\/product\/([^/]+)\/?$/);
  let productId = "";
  if (pathMatch) {
    try {
      productId = decodeURIComponent(pathMatch[1]);
    } catch {
      productId = pathMatch[1];
    }
  }
  const { products, loading } = useShop();

  useEffect(() => {
    if (!productId) {
      applyDefaultMeta();
      return;
    }

    if (loading) return;

    const product = products.find((p) => p.id === productId);
    if (!product) {
      applyDefaultMeta();
      return;
    }

    const baseUrl = getShareBaseUrl() || (typeof window !== "undefined" ? window.location.origin : "");
    const title = `${product.name} | ${DEFAULT_TITLE}`;
    const description =
      product.description?.trim() ||
      `Explore ${product.name} at ${DEFAULT_TITLE} — architectural furniture and curated interior pieces.`;
    const imageUrl =
      resolveAbsoluteUrl(product.image, baseUrl) ||
      (baseUrl ? `${baseUrl}/favicon.png` : "/favicon.png");
    const productUrl =
      getProductShareUrl(product.id) ||
      (typeof window !== "undefined" ? window.location.href : "");

    setMetaTag("property", "og:type", "product");
    setMetaTag("property", "og:site_name", DEFAULT_TITLE);
    setMetaTag("property", "og:title", title);
    setMetaTag("property", "og:description", description);
    setMetaTag("property", "og:image", imageUrl);
    setMetaTag("property", "og:url", productUrl);
    setMetaTag("property", "product:price:amount", String(product.price));
    setMetaTag("property", "product:price:currency", "ETB");

    setMetaTag("name", "twitter:card", "summary_large_image");
    setMetaTag("name", "twitter:title", title);
    setMetaTag("name", "twitter:description", description);
    setMetaTag("name", "twitter:image", imageUrl);

    return () => applyDefaultMeta();
  }, [productId, loading, products]);

  return null;
}
