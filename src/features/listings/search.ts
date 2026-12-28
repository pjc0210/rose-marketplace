import { createClient } from "@/lib/supabase/server";
import { getPhotoUrls } from "@/features/photos/storage";
import { categories, parseTags } from "./parse";

const PAGE_SIZE = 24;

export type SearchParams = Record<string, string | string[] | undefined>;
export type Filters = ReturnType<typeof parseFilters>;

/** Reads the filters from the page address. Anything invalid is ignored. */
export function parseFilters(params: SearchParams) {
  const text = (name: string) => String(params[name] ?? "").trim();
  const price = (name: string) => {
    const dollars = Number(text(name));
    return text(name) && dollars >= 0 && dollars <= 10_000 ? dollars : undefined;
  };

  return {
    keyword: text("keyword"),
    category: categories.find((value) => value === text("category")),
    tags: parseTags(text("tags")),
    min: price("min"),
    max: price("max"),
    sold: text("sold") === "yes",
    page: Math.min(Math.max(Math.trunc(Number(text("page"))) || 1, 1), 1000),
  };
}

export async function searchListings(filters: Filters) {
  const supabase = await createClient();
  const start = (filters.page - 1) * PAGE_SIZE;

  let query = supabase
    .from("listings")
    .select("id, title, price_cents, status, photos(storage_path), tags(name)")
    .eq("photos.position", 0)
    // Sellers and admins may read more than this, but it never belongs in the feed.
    .in("status", filters.sold ? ["active", "pending", "sold"] : ["active", "pending"])
    .gt("expires_at", new Date().toISOString())
    .order("created_on", { ascending: false })
    .order("id")
    .range(start, start + PAGE_SIZE); // One extra shows whether there's a next page.

  // Every word must appear. Keeping only letters and numbers makes this safe to
  // put in a filter.
  const words = filters.keyword.match(/[\p{L}\p{N}]+/gu) ?? [];
  for (const word of words.slice(0, 10)) {
    query = query.or(`title.ilike.%${word}%,description.ilike.%${word}%`);
  }
  if (filters.category) query = query.eq("category", filters.category);
  if (filters.tags.length > 0) {
    // "not null" drops listings that have none of these tags.
    query = query.in("tags.name", filters.tags).not("tags", "is", null);
  }
  if (filters.min !== undefined) query = query.gte("price_cents", toCents(filters.min));
  if (filters.max !== undefined) query = query.lte("price_cents", toCents(filters.max));

  const { data, error } = await query;
  if (error) throw new Error("Loading listings failed", { cause: error });

  const listings = data.slice(0, PAGE_SIZE);
  const urls = await getPhotoUrls(
    listings.flatMap(({ photos }) => photos.map((photo) => photo.storage_path)),
  );
  return {
    listings: listings.map(({ photos, ...listing }) => ({
      ...listing,
      coverUrl: urls.get(photos[0]?.storage_path),
    })),
    hasNextPage: data.length > PAGE_SIZE,
  };
}

function toCents(dollars: number) {
  return Math.round(dollars * 100);
}
