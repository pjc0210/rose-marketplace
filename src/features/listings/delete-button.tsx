"use client";

import { deleteListing } from "./actions";

export function DeleteButton({ id, title }: { id: string; title: string }) {
  return (
    <form
      action={deleteListing.bind(null, id)}
      onSubmit={(event) => {
        if (!confirm(`Delete "${title}"? This can't be undone.`)) event.preventDefault();
      }}
    >
      <button className="py-2 text-red-700 underline">Delete</button>
    </form>
  );
}
