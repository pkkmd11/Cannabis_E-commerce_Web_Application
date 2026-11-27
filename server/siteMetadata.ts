import type { SiteSettings } from "@shared/schema";
import {
  DEFAULT_SITE_DESCRIPTION,
  DEFAULT_SITE_IMAGE_URL,
  DEFAULT_SITE_NAME,
  DEFAULT_SITE_PAGE_TITLE,
  getSiteImageUrl,
} from "@shared/siteMetadata";

export {
  DEFAULT_SITE_DESCRIPTION,
  DEFAULT_SITE_IMAGE_URL,
  DEFAULT_SITE_NAME,
  DEFAULT_SITE_PAGE_TITLE,
} from "@shared/siteMetadata";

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
  const imageUrl = getSiteImageUrl(settings?.logoUrl);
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
