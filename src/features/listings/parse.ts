import { Constants } from "@/lib/supabase/database.types";

export const { item_category: categories, item_condition: conditions } =
  Constants.public.Enums;

const MAX_PRICE = 10_000;

/** "Dorm, mini  fridge, dorm" becomes ["dorm", "mini fridge"]. */
export function parseTags(text: string) {
  const tags = text
    .toLowerCase()
    .split(",")
    .map((tag) => tag.trim().replace(/\s+/g, " "))
    .filter(Boolean);
  return [...new Set(tags)];
}

/** Reads the listing form. The database enforces the same limits. */
export function parseListing(formData: FormData) {
  const text = (name: string) => String(formData.get(name) ?? "").trim();

  const title = text("title");
  const description = text("description");
  const price = text("price");
  const category = categories.find((value) => value === text("category"));
  const condition = conditions.find((value) => value === text("condition"));
  const tags = parseTags(text("tags"));

  if (!title || title.length > 100) return { error: "Add a title of up to 100 characters." };
  if (!description || description.length > 2000) {
    return { error: "Add a description of up to 2,000 characters." };
  }
  if (!/^\d+(\.\d{1,2})?$/.test(price) || Number(price) > MAX_PRICE) {
    return { error: "Enter a price from 0 to 10,000, like 25 or 12.50." };
  }
  if (!category || !condition) return { error: "Choose a category and a condition." };
  if (tags.length < 1 || tags.length > 5) {
    return { error: "Add 1 to 5 tags, separated by commas." };
  }
  if (tags.some((tag) => !/^[a-z0-9][a-z0-9 -]{0,29}$/.test(tag))) {
    return {
      error: "Tags can use letters, numbers, spaces and hyphens, up to 30 characters each.",
    };
  }

  return {
    listing: {
      p_title: title,
      p_description: description,
      p_price_cents: Math.round(Number(price) * 100),
      p_category: category,
      p_condition: condition,
      p_tags: tags,
    },
  };
}
