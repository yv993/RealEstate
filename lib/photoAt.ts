/** Widths an uploaded photo is saved in (see shrinkPhoto.ts). The large one's address is kept with the home. */
export const UPLOAD_WIDTHS = { large: 1600, small: 800 } as const;

/**
 * Unsplash's own scale: 40 weighs the same as the 75 used on Vercel and is closer to the original.
 * WebP on purpose: AVIF is about a tenth lighter, but unpacking it made the photo changes stutter on
 * sharp phone screens.
 */
const QUALITY = 40;

const UPLOADED = new RegExp(`(/property-images/.+)-${UPLOAD_WIDTHS.large}\\.jpg$`);

/**
 * The address of a photo in the width a screen needs.
 * - Unsplash cuts its photos to any width itself.
 *   The width written in our own address is the most that photo is ever shown at, so it is the limit.
 * - A photo uploaded in the admin has two ready sizes.
 * - Anything else is used as it is.
 */
export function photoAt(src: string, width: number, quality = QUALITY): string {
  if (src.startsWith("https://images.unsplash.com/")) {
    const url = new URL(src);
    const most = Number(url.searchParams.get("w")) || width;
    url.searchParams.delete("auto");
    url.searchParams.set("fm", "webp");
    url.searchParams.set("w", String(Math.min(width, most)));
    url.searchParams.set("q", String(quality));
    return url.href;
  }
  if (width <= UPLOAD_WIDTHS.small) return src.replace(UPLOADED, `$1-${UPLOAD_WIDTHS.small}.jpg`);
  return src;
}
