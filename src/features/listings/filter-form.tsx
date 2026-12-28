import Form from "next/form";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { label } from "./format";
import { categories } from "./parse";
import type { Filters } from "./search";

export function FilterForm({ filters }: { filters: Filters }) {
  const { keyword, category, tags, min, max, sold } = filters;
  const filtersOn = [
    category,
    tags.length > 0,
    min !== undefined,
    max !== undefined,
    sold,
  ].filter(Boolean).length;

  return (
    // The key resets the fields when the address changes, such as with Back.
    <Form action="/" key={JSON.stringify(filters)} className="my-6 flex flex-col gap-4">
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <TextField
            id="keyword"
            name="keyword"
            type="search"
            label="Search"
            placeholder="Mini fridge"
            defaultValue={keyword}
          />
        </div>
        <Button>Search</Button>
      </div>
      {/* Stays closed after searching, so the results are visible on a phone. */}
      <details>
        <summary className="w-fit cursor-pointer py-2 text-sm font-medium">
          Filters{filtersOn > 0 && ` (${filtersOn} on)`}
        </summary>
        <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SelectField
            id="category"
            name="category"
            label="Category"
            defaultValue={category ?? ""}
          >
            <option value="">Any</option>
            {categories.map((value) => (
              <option key={value} value={value}>
                {label(value)}
              </option>
            ))}
          </SelectField>
          <TextField
            id="tags"
            name="tags"
            label="Tags"
            hint="Separate with commas to match any of them."
            placeholder="dorm, desk"
            defaultValue={tags.join(", ")}
            autoCapitalize="none"
          />
          <TextField
            id="min"
            name="min"
            type="number"
            label="Lowest price ($)"
            min={0}
            step="any"
            inputMode="decimal"
            defaultValue={min}
          />
          <TextField
            id="max"
            name="max"
            type="number"
            label="Highest price ($)"
            min={0}
            step="any"
            inputMode="decimal"
            defaultValue={max}
          />
        </div>
        <label className="mt-4 flex w-fit items-center gap-2 py-2">
          <input
            type="checkbox"
            name="sold"
            value="yes"
            defaultChecked={sold}
            className="size-5 accent-brand"
          />
          Include sold items
        </label>
        <div className="mt-2 flex items-center gap-4">
          <Button>Apply filters</Button>
          <Link href="/" className="py-2 underline">
            Clear all
          </Link>
        </div>
      </details>
    </Form>
  );
}
