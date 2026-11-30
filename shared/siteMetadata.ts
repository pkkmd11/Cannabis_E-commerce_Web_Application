export const DEFAULT_SITE_NAME = "DeeDo ZeeYo";
export const DEFAULT_SITE_DESCRIPTION =
  "Discover DeeDoZeeYo's collection of premium cannabis products and accessories. Explore our curated selection and browse our online store.";
export const DEFAULT_SITE_PAGE_TITLE =
  "DeeDo ZeeYo | Premium Cannabis Products";
export const DEFAULT_SITE_IMAGE_URL = "https://deedozeeyo.com/og-image.png";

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

export function getImageContentType(value: string): string {
  try {
    const pathname = new URL(value, SITE_ORIGIN).pathname.toLowerCase();
    const extension = pathname.slice(pathname.lastIndexOf("."));
    switch (extension) {
      case ".png":
        return "image/png";
      case ".gif":
        return "image/gif";
      case ".webp":
        return "image/webp";
      case ".avif":
        return "image/avif";
      case ".jpg":
      case ".jpeg":
      default:
        return "image/jpeg";
    }
  } catch {
    return "image/jpeg";
  }
}
