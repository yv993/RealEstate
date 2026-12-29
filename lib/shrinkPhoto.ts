import { UPLOAD_WIDTHS } from "./photoAt";

export type PhotoSize = { width: number; file: Blob };

/** Makes the two light sizes of a chosen photo in the browser, before it is uploaded. Never enlarges. */
export async function shrinkPhoto(photo: Blob): Promise<{ large: PhotoSize; small: PhotoSize }> {
  const bitmap = await createImageBitmap(photo, { imageOrientation: "from-image" }).catch(() => {
    throw new Error("This file could not be read as a photo. Please use a JPG, PNG or WebP picture.");
  });
  const make = async (most: number): Promise<PhotoSize> => {
    const width = Math.min(most, bitmap.width);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = Math.max(1, Math.round((bitmap.height * width) / bitmap.width));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This browser could not prepare the photo.");
    ctx.fillStyle = "#fff"; // JPG has no see-through parts
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const file = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.8));
    if (!file) throw new Error("This browser could not prepare the photo.");
    return { width, file };
  };
  try {
    return { large: await make(UPLOAD_WIDTHS.large), small: await make(UPLOAD_WIDTHS.small) };
  } finally {
    bitmap.close();
  }
}
