import type { ComponentProps, ReactNode } from "react";

type Labelled = { id: string; label: string; hint?: string };

const control =
  "w-full rounded-lg border border-stone-400 bg-white px-3 py-3 text-base focus-visible:outline-2 focus-visible:outline-brand";

export function TextField({ label, hint, ...props }: Labelled & ComponentProps<"input">) {
  return (
    <Field id={props.id} label={label} hint={hint}>
      <input className={control} aria-describedby={hintId(props.id, hint)} {...props} />
    </Field>
  );
}

export function TextArea({ label, hint, ...props }: Labelled & ComponentProps<"textarea">) {
  return (
    <Field id={props.id} label={label} hint={hint}>
      <textarea className={control} aria-describedby={hintId(props.id, hint)} {...props} />
    </Field>
  );
}

export function SelectField({ label, hint, ...props }: Labelled & ComponentProps<"select">) {
  return (
    <Field id={props.id} label={label} hint={hint}>
      <select className={control} aria-describedby={hintId(props.id, hint)} {...props} />
    </Field>
  );
}

function hintId(id: string, hint?: string) {
  return hint && `${id}-hint`;
}

function Field({ id, label, hint, children }: Labelled & { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && (
        <p id={hintId(id, hint)} className="text-sm text-stone-600">
          {hint}
        </p>
      )}
    </div>
  );
}
