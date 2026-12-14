import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { SITE_URL } from "../config";

export function getCanonicalSiteUrl(): string {
  return SITE_URL.replace(/\/+$/, "");
}

export function useDocumentMetadata(
  title: string,
  description: string,
  canonicalPath?: string,
): void {
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = title;

    let descriptionTag = document.querySelector<HTMLMetaElement>(
      'meta[name="description"]',
    );
    if (!descriptionTag) {
      descriptionTag = document.createElement("meta");
      descriptionTag.name = "description";
      document.head.appendChild(descriptionTag);
    }
    descriptionTag.content = description;

    let canonicalTag = document.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]',
    );
    if (!canonicalTag) {
      canonicalTag = document.createElement("link");
      canonicalTag.rel = "canonical";
      document.head.appendChild(canonicalTag);
    }
    canonicalTag.href = new URL(
      canonicalPath ?? pathname,
      `${getCanonicalSiteUrl()}/`,
    ).toString();
  }, [title, description, canonicalPath, pathname]);
}
