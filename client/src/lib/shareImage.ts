export const RECOMMENDED_SHARE_IMAGE_WIDTH = 1200;
export const RECOMMENDED_SHARE_IMAGE_HEIGHT = 630;
export const MIN_SHARE_IMAGE_ASPECT_RATIO = 1.6;
export const MAX_SHARE_IMAGE_ASPECT_RATIO = 2;

export function getShareImageWarning(
  width: number,
  height: number,
): string | null {
  const aspectRatio = width / height;
  const hasUnsuitableShape =
    aspectRatio < MIN_SHARE_IMAGE_ASPECT_RATIO ||
    aspectRatio > MAX_SHARE_IMAGE_ASPECT_RATIO;
  const hasLowResolution =
    width < RECOMMENDED_SHARE_IMAGE_WIDTH ||
    height < RECOMMENDED_SHARE_IMAGE_HEIGHT;

  if (!hasUnsuitableShape && !hasLowResolution) {
    return null;
  }

  return `This image is ${width} × ${height}px (${aspectRatio.toFixed(2)}:1) and may appear small or be cropped in shared links. A wide landscape image around ${RECOMMENDED_SHARE_IMAGE_WIDTH} × ${RECOMMENDED_SHARE_IMAGE_HEIGHT}px is recommended. You can still use this image.`;
}

export function fitDimensionsWithinLimit(
  width: number,
  height: number,
  maxDimension: number,
): { width: number; height: number } {
  const scale = Math.min(1, maxDimension / Math.max(width, height));
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  };
}
