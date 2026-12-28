import type { ComponentProps } from "react";

type Props = ComponentProps<"input"> & { id: string; label: string };

export function TextField({ id, label, ...props }: Props) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        className="rounded-lg border border-stone-400 bg-white px-3 py-3 text-base focus-visible:outline-2 focus-visible:outline-brand"
        {...props}
      />
    </div>
  );
}
