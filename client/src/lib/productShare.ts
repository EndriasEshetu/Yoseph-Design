import { SITE_URL } from "../config";
import { Product } from "../data/products";
import { SITE_NAME } from "../config/site";

export type SocialSharePlatform =
  | "tiktok"
  | "instagram"
  | "whatsapp"
  | "facebook"
  | "linkedin"
  | "telegram";

export type NativeShareOutcome =
  | { status: "shared" }
  | { status: "cancelled" }
  | { status: "fallback"; imageDownloaded: boolean; linkCopied: boolean; reason: "unsupported" | "cors" | "network" | "missing-image" | "share-failed" };

const MIME_EXTENSION_MAP: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/svg+xml": "svg",
};

const EXTENSION_MIME_MAP: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
  svg: "image/svg+xml",
};

export function getShareBaseUrl(): string {
  if (typeof window === "undefined") {
    return (SITE_URL || "").replace(/\/$/, "");
  }
  return (SITE_URL || window.location.origin).replace(/\/$/, "");
}

export function getProductShareUrl(productId: string): string {
  const base = getShareBaseUrl();
  if (!base || !productId) return "";
  return `${base}/product/${encodeURIComponent(productId)}`;
}

export function resolveAbsoluteUrl(url: string, baseUrl?: string): string {
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;

  const base = (baseUrl || getShareBaseUrl() || (typeof window !== "undefined" ? window.location.origin : "")).replace(/\/$/, "");
  if (!base) return trimmed;

  try {
    return new URL(trimmed, `${base}/`).toString();
  } catch {
    return trimmed;
  }
}

function truncateText(value: string, maxLength = 160): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 3).trimEnd()}...`;
}

export function buildProductShareText(
  product: Product,
  options: { includeDescription?: boolean; includeUrl?: boolean } = {},
): string {
  const { includeDescription = true, includeUrl = false } = options;
  const lines = [`${product.name} — Br ${product.price.toLocaleString()}`];

  if (includeDescription && product.description?.trim()) {
    lines.push(truncateText(product.description, 150));
  }

  if (includeUrl) {
    const shareUrl = getProductShareUrl(product.id);
    if (shareUrl) {
      lines.push(shareUrl);
    }
  }

  return lines.join("\n\n");
}

function sanitizeFileBaseName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "yoseph-design-product";
}

function inferImageMimeType(blob: Blob, imageUrl: string): string {
  if (blob.type && blob.type.startsWith("image/")) {
    return blob.type.split(";")[0].trim().toLowerCase();
  }

  try {
    const pathname = new URL(imageUrl).pathname.toLowerCase();
    const ext = pathname.split(".").pop() || "";
    if (ext && EXTENSION_MIME_MAP[ext]) {
      return EXTENSION_MIME_MAP[ext];
    }
  } catch {
    // Ignore URL parse error and fall back to image/jpeg
  }

  return "image/jpeg";
}

function buildImageFileName(productName: string, mimeType: string): string {
  const ext = MIME_EXTENSION_MAP[mimeType] || "jpg";
  return `${sanitizeFileBaseName(productName)}.${ext}`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text || typeof window === "undefined") return false;

  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back to execCommand copy below
    }
  }

  if (typeof document === "undefined") return false;

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

export function triggerBlobDownload(blob: Blob, fileName: string): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = fileName;
    link.rel = "noopener noreferrer";
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
    return true;
  } catch {
    URL.revokeObjectURL(objectUrl);
    return false;
  }
}

async function fetchProductImageBlob(
  rawImageUrl: string,
): Promise<{ blob: Blob; mimeType: string } | { error: "missing-image" | "cors" | "network" }> {
  const absoluteImageUrl = resolveAbsoluteUrl(rawImageUrl);
  if (!absoluteImageUrl) {
    return { error: "missing-image" };
  }

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { error: "network" };
  }

  try {
    const response = await fetch(absoluteImageUrl, {
      mode: "cors",
      cache: "no-cache",
    });

    if (!response.ok) {
      return { error: "network" };
    }

    const blob = await response.blob();
    if (!blob || blob.size === 0) {
      return { error: "network" };
    }

    const mimeType = inferImageMimeType(blob, absoluteImageUrl);
    return { blob, mimeType };
  } catch (err) {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return { error: "network" };
    }
    // Browsers throw TypeError for both CORS blocks and network failures
    if (err instanceof TypeError) {
      return { error: "cors" };
    }
    return { error: "network" };
  }
}

async function convertBlobToPngFile(blob: Blob, productName: string): Promise<File | null> {
  if (typeof document === "undefined" || typeof Image === "undefined") {
    return null;
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Image decode failed"));
      image.src = objectUrl;
    });

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) return null;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, width, height);
    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!pngBlob) return null;

    return new File([pngBlob], buildImageFileName(productName, "image/png"), {
      type: "image/png",
    });
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function buildShareablePayload(
  file: File,
  product: Product,
  productUrl: string,
): ShareData | null {
  if (typeof navigator === "undefined" || typeof navigator.canShare !== "function") {
    return null;
  }

  const title = `${product.name} | ${SITE_NAME}`;
  const textWithUrl = buildProductShareText(product, {
    includeDescription: true,
    includeUrl: true,
  });

  // Pass both `url` and include the URL inside `text` so apps that drop `url`
  // when a file is attached (such as WhatsApp on iOS) still keep the clickable link.
  const fullPayload: ShareData = {
    files: [file],
    title,
    text: textWithUrl,
    url: productUrl,
  };
  if (navigator.canShare(fullPayload)) {
    return fullPayload;
  }

  const fileAndTextPayload: ShareData = {
    files: [file],
    title,
    text: textWithUrl,
  };
  if (navigator.canShare(fileAndTextPayload)) {
    return fileAndTextPayload;
  }

  return null;
}

export async function shareProductImageAndLink(
  product: Product,
  imageUrl: string,
): Promise<NativeShareOutcome> {
  const productUrl = getProductShareUrl(product.id);
  const fetched = await fetchProductImageBlob(imageUrl);

  if ("error" in fetched) {
    const linkCopied = await copyTextToClipboard(productUrl);
    return {
      status: "fallback",
      imageDownloaded: false,
      linkCopied,
      reason: fetched.error,
    };
  }

  const { blob, mimeType } = fetched;
  const fileName = buildImageFileName(product.name, mimeType);
  let shareFile = new File([blob], fileName, { type: mimeType });

  const supportsWebShare =
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function";

  if (supportsWebShare) {
    let payload = buildShareablePayload(shareFile, product, productUrl);

    // Some browsers reject WebP/AVIF in navigator.canShare({ files }) but accept PNG.
    if (!payload && mimeType !== "image/png") {
      const pngFile = await convertBlobToPngFile(blob, product.name);
      if (pngFile) {
        const pngPayload = buildShareablePayload(pngFile, product, productUrl);
        if (pngPayload) {
          shareFile = pngFile;
          payload = pngPayload;
        }
      }
    }

    if (payload) {
      try {
        await navigator.share(payload);
        return { status: "shared" };
      } catch (err) {
        if ((err as DOMException)?.name === "AbortError") {
          return { status: "cancelled" };
        }
        // Other errors (e.g. NotAllowedError if gesture expired) fall through to download + copy
        const imageDownloaded = triggerBlobDownload(shareFile, shareFile.name);
        const linkCopied = await copyTextToClipboard(productUrl);
        return {
          status: "fallback",
          imageDownloaded,
          linkCopied,
          reason: "share-failed",
        };
      }
    }
  }

  const imageDownloaded = triggerBlobDownload(blob, fileName);
  const linkCopied = await copyTextToClipboard(productUrl);
  return {
    status: "fallback",
    imageDownloaded,
    linkCopied,
    reason: "unsupported",
  };
}

export async function downloadImageAndCopyProductLink(
  product: Product,
  imageUrl: string,
): Promise<{ imageDownloaded: boolean; linkCopied: boolean; errorReason?: "missing-image" | "cors" | "network" }> {
  const productUrl = getProductShareUrl(product.id);
  const fetched = await fetchProductImageBlob(imageUrl);

  if ("error" in fetched) {
    const linkCopied = await copyTextToClipboard(productUrl);
    return {
      imageDownloaded: false,
      linkCopied,
      errorReason: fetched.error,
    };
  }

  const fileName = buildImageFileName(product.name, fetched.mimeType);
  const imageDownloaded = triggerBlobDownload(fetched.blob, fileName);
  const linkCopied = await copyTextToClipboard(productUrl);
  return { imageDownloaded, linkCopied };
}

export function getSocialShareUrl(
  platform: Exclude<SocialSharePlatform, "instagram" | "tiktok">,
  product: Product,
): string {
  const productUrl = getProductShareUrl(product.id);
  if (!productUrl) return "";

  const encodedUrl = encodeURIComponent(productUrl);
  const descriptiveText = buildProductShareText(product, {
    includeDescription: true,
    includeUrl: false,
  });

  switch (platform) {
    case "whatsapp": {
      const fullMessage = `${descriptiveText}\n\n${productUrl}`;
      return `https://wa.me/?text=${encodeURIComponent(fullMessage)}`;
    }
    case "telegram":
      return `https://t.me/share/url?url=${encodedUrl}&text=${encodeURIComponent(descriptiveText)}`;
    case "facebook":
      return `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;
    case "linkedin":
      return `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`;
  }
}
