import type { SiteSettings } from "@shared/schema";

export const DEFAULT_SITE_NAME = "DeeDo ZeeYo";
export const DEFAULT_SITE_DESCRIPTION =
  "Explore the DeeDo ZeeYo product collection and contact us to order.";
export const DEFAULT_SITE_PAGE_TITLE =
  "DeeDo ZeeYo | Premium Cannabis Products";
export const DEFAULT_SITE_IMAGE_URL = "https://deedozeeyo.com/og-image.jpg";
const SITE_ORIGIN = "https://deedozeeyo.com";

type SiteBranding = Pick<SiteSettings, "siteName" | "tagline" | "logoUrl">;

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function getAbsoluteImageUrl(value: string | null | undefined): string {
  if (!value?.trim()) return DEFAULT_SITE_IMAGE_URL;

  try {
    const imageUrl = new URL(value.trim(), SITE_ORIGIN);
    return imageUrl.protocol === "https:"
      ? imageUrl.toString()
      : DEFAULT_SITE_IMAGE_URL;
  } catch {
    return DEFAULT_SITE_IMAGE_URL;
  }
}

export function renderSiteMetadata(
  html: string,
  settings?: SiteBranding | null,
): string {
  const siteName = settings?.siteName?.trim() || DEFAULT_SITE_NAME;
  const description =
    settings?.tagline?.trim() || DEFAULT_SITE_DESCRIPTION;
  const pageTitle =
    siteName === DEFAULT_SITE_NAME
      ? DEFAULT_SITE_PAGE_TITLE
      : siteName;
  const imageUrl = getAbsoluteImageUrl(settings?.logoUrl);
  const imageAlt = `${siteName} logo`;

  const replacements: Record<string, string> = {
    __SITE_PAGE_TITLE__: pageTitle,
    __SITE_DESCRIPTION__: description,
    __SITE_NAME__: siteName,
    __SITE_IMAGE_URL__: imageUrl,
    __SITE_IMAGE_ALT__: imageAlt,
  };

  return Object.entries(replacements).reduce(
    (result, [placeholder, value]) =>
      result.replaceAll(placeholder, escapeHtml(value)),
    html,
  );
}
