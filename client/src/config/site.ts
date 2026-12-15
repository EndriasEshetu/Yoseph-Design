export const SITE_NAME = "Yoza";
const configuredSiteUrl = import.meta.env.VITE_SITE_URL?.trim().replace(/\/+$/, "");
export const SITE_URL = configuredSiteUrl || "https://www.yoza.et";
export const CONTACT_EMAIL = "yosephdesign@gmail.com";

export const SOCIAL_LINKS = {
  tiktok: "https://www.tiktok.com/@yosephdesign",
  instagram: "https://www.instagram.com/yosephdesign",
  youtube: "https://www.youtube.com/@yosephdesign1",
  facebook: "#",
  linkedin: "https://www.linkedin.com/in/yosephdesign",
  telegram: "https://t.me/yosephdesign",
  email: `https://mail.google.com/mail/?view=cm&to=${CONTACT_EMAIL}`,
} as const;
