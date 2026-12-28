import { createClient } from "@/lib/supabase/server";

const BUCKET = "listing-photos";

/** Uploads to the seller's folder and returns the new paths, all or nothing. */
export async function uploadPhotos(sellerId: string, files: File[]) {
  const { storage } = await createClient();
  const uploads = files.map((file) => ({
    file,
    path: `${sellerId}/${crypto.randomUUID()}.jpg`,
  }));

  const results = await Promise.all(
    uploads.map(({ file, path }) =>
      storage.from(BUCKET).upload(path, file, { contentType: file.type }),
    ),
  );

  const failed = results.find((result) => result.error);
  if (failed) {
    await deletePhotos(uploads.map(({ path }) => path));
    throw new Error("Uploading photos failed", { cause: failed.error });
  }
  return uploads.map(({ path }) => path);
}

/** Leftover files are harmless, so a failure is logged instead of shown. */
export async function deletePhotos(paths: string[]) {
  if (paths.length === 0) return;
  const { storage } = await createClient();
  const { error } = await storage.from(BUCKET).remove(paths);
  if (error) console.error("Deleting photos failed:", error.message);
}

/** Photos are private, so each one needs a link. They last an hour. */
export async function getPhotoUrls(paths: string[]) {
  if (paths.length === 0) return new Map<string, string>();
  const { storage } = await createClient();
  const { data, error } = await storage.from(BUCKET).createSignedUrls(paths, 3600);
  if (error) throw new Error("Loading photos failed", { cause: error });
  const urls = new Map<string, string>();
  for (const { path, signedUrl } of data) {
    if (path && signedUrl) urls.set(path, signedUrl);
  }
  return urls;
}
