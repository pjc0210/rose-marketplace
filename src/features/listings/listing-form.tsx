"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { SelectField, TextArea, TextField } from "@/components/ui/field";
import { PhotoPicker, type Photo } from "@/features/photos/photo-picker";
import { Constants, type Tables } from "@/lib/supabase/database.types";
import { saveListing } from "./actions";
import { label } from "./format";

const { item_category: categories, item_condition: conditions } = Constants.public.Enums;

type Props = {
  /** Leave out to create a new listing. */
  listing?: Pick<
    Tables<"listings">,
    "id" | "title" | "description" | "price_cents" | "category" | "condition"
  > & { tags: string[]; photos: Photo[] };
};

export function ListingForm({ listing }: Props) {
  const [photos, setPhotos] = useState<Photo[]>(listing?.photos ?? []);
  const [addingPhotos, setAddingPhotos] = useState(false);
  const [error, save, pending] = useActionState(
    saveListing.bind(null, listing?.id),
    undefined,
  );

  // Not a form action, because React would clear the fields after an error.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    for (const photo of photos) formData.append("photos", photo.value);
    startTransition(() => save(formData));
  }

  return (
    <form onSubmit={submit} className="flex max-w-xl flex-col gap-5">
      <PhotoPicker
        photos={photos}
        onChange={setPhotos}
        busy={addingPhotos}
        onBusyChange={setAddingPhotos}
      />
      <TextField
        id="title"
        name="title"
        label="Title"
        placeholder="Mini fridge"
        defaultValue={listing?.title}
        maxLength={100}
        required
      />
      <TextArea
        id="description"
        name="description"
        label="Description"
        hint="Size, age, flaws, and where to pick it up."
        defaultValue={listing?.description}
        maxLength={2000}
        rows={4}
        required
      />
      <TextField
        id="price"
        name="price"
        label="Price ($)"
        hint="Enter 0 to give it away."
        inputMode="decimal"
        defaultValue={listing && listing.price_cents / 100}
        required
      />
      <SelectField
        id="category"
        name="category"
        label="Category"
        defaultValue={listing?.category ?? ""}
        required
      >
        <Options values={categories} />
      </SelectField>
      <SelectField
        id="condition"
        name="condition"
        label="Condition"
        defaultValue={listing?.condition ?? ""}
        required
      >
        <Options values={conditions} />
      </SelectField>
      <TextField
        id="tags"
        name="tags"
        label="Tags"
        hint="1 to 5, separated by commas."
        placeholder="dorm, mini fridge"
        defaultValue={listing?.tags.join(", ")}
        autoCapitalize="none"
        required
      />
      <ErrorMessage>{error}</ErrorMessage>
      <Button disabled={pending || addingPhotos}>
        {pending ? "Saving…" : listing ? "Save changes" : "Post item"}
      </Button>
    </form>
  );
}

function Options({ values }: { values: readonly string[] }) {
  return (
    <>
      <option value="" disabled>
        Choose one
      </option>
      {values.map((value) => (
        <option key={value} value={value}>
          {label(value)}
        </option>
      ))}
    </>
  );
}
