export const DEFAULT_SITE_NAME = "DeeDo ZeeYo";
export const DEFAULT_SITE_DESCRIPTION =
  "Explore the DeeDo ZeeYo product collection and contact us to order.";
export const DEFAULT_SITE_PAGE_TITLE =
  "DeeDo ZeeYo | Premium Cannabis Products";
export const DEFAULT_SITE_IMAGE_URL = "https://deedozeeyo.com/og-image.jpg";

const SITE_ORIGIN = "https://deedozeeyo.com";

export function getSiteImageUrl(value: string | null | undefined): string {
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
