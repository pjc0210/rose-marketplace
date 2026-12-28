const MAX_EDGE = 1600;
const MAX_BYTES = 750_000;

/**
 * Shrinks a photo and re-encodes it as a JPEG. Only the pixels are copied, so
 * the location and other details a phone hides in the file are left behind.
 */
export async function compressPhoto(file: File): Promise<File> {
  const image = await createImageBitmap(file);

  // Detailed photos can still be too big, so try again smaller.
  for (const shrink of [1, 0.75, 0.5, 0.35]) {
    const scale = Math.min(1, MAX_EDGE / Math.max(image.width, image.height)) * shrink;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));

    const context = canvas.getContext("2d")!;
    // JPEG has no transparency. Without this, clear areas turn black.
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.8),
    );
    if (blob && blob.size <= MAX_BYTES) {
      return new File([blob], "photo.jpg", { type: "image/jpeg" });
    }
  }
  throw new Error("Photo is too large");
}
