import { decode } from "jpeg-js";
import { toByteArray } from "base64-js";
// Only the camera's own small JPEG thumbnail, never the original or an import.
export function thumbnailPixels(base64: string) {
  if (!base64 || base64.length > 130000) return;
  try {
    const image = decode(toByteArray(base64), {
      useTArray: true,
      maxResolutionInMP: 0.06,
      maxMemoryUsageInMB: 8,
      tolerantDecoding: false,
    });
    if (image.width === 224 && image.height === 224) return image;
  } catch {
    // Missing pixel evidence must not block meal review.
  }
}
