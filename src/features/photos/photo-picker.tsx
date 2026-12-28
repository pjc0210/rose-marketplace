"use client";

import Image from "next/image";
import { useState, type ChangeEvent } from "react";
import { ErrorMessage } from "@/components/ui/error-message";
import { compressPhoto } from "./compress";

export const MAX_PHOTOS = 5;

/** `value` is what gets saved: a new file, or the path of a stored photo. */
export type Photo = { url: string; value: File | string };

type Props = {
  photos: Photo[];
  onChange: (photos: Photo[]) => void;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
};

export function PhotoPicker({ photos, onChange, busy, onBusyChange }: Props) {
  const [error, setError] = useState<string>();

  async function addPhotos(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = ""; // Lets the same photo be picked again.

    const room = MAX_PHOTOS - photos.length;
    setError(files.length > room ? `You can add up to ${MAX_PHOTOS} photos.` : undefined);
    onBusyChange(true);

    const added: Photo[] = [];
    // One at a time, because full-size photos use a lot of a phone's memory.
    for (const file of files.slice(0, room)) {
      try {
        const compressed = await compressPhoto(file);
        added.push({ url: URL.createObjectURL(compressed), value: compressed });
      } catch {
        setError(`We couldn't read ${file.name}. Try a different photo.`);
      }
    }
    onChange([...photos, ...added]);
    onBusyChange(false);
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-sm font-medium">Photos</legend>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {photos.map((photo, index) => (
          <li key={photo.url} className="relative aspect-square">
            <Image
              src={photo.url}
              alt={`Photo ${index + 1}`}
              fill
              unoptimized
              className="rounded-lg object-cover"
            />
            <button
              type="button"
              aria-label={`Remove photo ${index + 1}`}
              disabled={busy}
              onClick={() => onChange(photos.filter((other) => other !== photo))}
              className="absolute right-1 top-1 size-9 rounded-full bg-white/90 text-lg leading-none shadow"
            >
              ×
            </button>
          </li>
        ))}
        {photos.length < MAX_PHOTOS && (
          <li>
            <label className="flex aspect-square cursor-pointer items-center justify-center rounded-lg border border-dashed border-stone-500 bg-white text-center text-sm focus-within:outline-2 focus-within:outline-brand">
              {busy ? "Adding…" : "Add photos"}
              {/* Naming the types makes iPhones convert HEIC photos to JPEG. */}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={busy}
                onChange={addPhotos}
                className="sr-only"
              />
            </label>
          </li>
        )}
      </ul>
      <p className="text-sm text-stone-600">
        Add 1 to {MAX_PHOTOS}. The first is the cover. Location data is removed.
      </p>
      <ErrorMessage>{error}</ErrorMessage>
    </fieldset>
  );
}
