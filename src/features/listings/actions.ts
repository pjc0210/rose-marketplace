"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/features/auth/session";
import { deletePhotos, uploadPhotos } from "@/features/photos/storage";
import { createClient } from "@/lib/supabase/server";
import { parseListing } from "./parse";

const SAVE_FAILED = "We couldn't save your listing. Try again in a few minutes.";

/** Creates a listing, or updates `id`. Returns an error message if it fails. */
export async function saveListing(
  id: string | undefined,
  _previous: string | undefined,
  formData: FormData,
) {
  const user = await requireUser();

  const { listing, error: invalid } = parseListing(formData);
  if (invalid !== undefined) return invalid;

  // In display order: files are new, and strings are paths already stored.
  const photos = formData.getAll("photos");
  if (photos.length < 1 || photos.length > 5) return "Add 1 to 5 photos.";

  const supabase = await createClient();
  let sellerId = user.id;
  let oldPaths: string[] = [];
  if (id) {
    const { data } = await supabase
      .from("listings")
      .select("seller_id, photos(storage_path)")
      .eq("id", id)
      .maybeSingle();
    if (!data) return "This listing no longer exists.";
    sellerId = data.seller_id;
    oldPaths = data.photos.map((photo) => photo.storage_path);
  }

  let newPaths: string[];
  try {
    newPaths = await uploadPhotos(
      sellerId,
      photos.filter((photo) => photo instanceof File),
    );
  } catch (error) {
    console.error(error);
    return "We couldn't upload your photos. Try again in a few minutes.";
  }

  const uploaded = newPaths.values();
  const paths = photos.map((photo) =>
    photo instanceof File ? uploaded.next().value! : photo,
  );

  const { error } = await supabase.rpc("save_listing", {
    ...listing,
    p_photos: paths,
    p_id: id,
  });
  if (error) {
    console.error("Saving a listing failed:", error.code, error.message);
    await deletePhotos(newPaths);
    return SAVE_FAILED;
  }

  await deletePhotos(oldPaths.filter((path) => !paths.includes(path)));
  revalidatePath("/my-listings");
  redirect("/my-listings");
}

export async function setListingStatus(id: string, status: "active" | "pending" | "sold") {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase
    .from("listings")
    .update({ status })
    .eq("id", id)
    .select("id")
    .single();
  if (error) throw new Error("Updating a listing failed", { cause: error });
  revalidatePath("/my-listings");
}

export async function deleteListing(id: string) {
  await requireUser();
  const supabase = await createClient();

  // Read the paths first: deleting the listing also deletes its photo rows.
  const { data: photos } = await supabase
    .from("photos")
    .select("storage_path")
    .eq("listing_id", id);
  const { error } = await supabase
    .from("listings")
    .delete()
    .eq("id", id)
    .select("id")
    .single();
  if (error) throw new Error("Deleting a listing failed", { cause: error });

  await deletePhotos((photos ?? []).map((photo) => photo.storage_path));
  revalidatePath("/my-listings");
}
