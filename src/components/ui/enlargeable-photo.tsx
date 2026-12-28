"use client";

import Image from "next/image";
import { useRef, useState } from "react";

/** Fills its container, and opens full screen when pressed. */
export function EnlargeablePhoto({ src, alt }: { src: string; alt: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-label={`Enlarge ${alt}`}
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
        className="absolute inset-0 cursor-zoom-in overflow-hidden rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <Image src={src} alt={alt} fill unoptimized className="object-cover" />
      </button>
      {/* Pressing anywhere closes it. So does the Escape key. */}
      <dialog
        ref={dialog}
        aria-label={alt}
        onClick={() => dialog.current?.close()}
        onClose={() => setOpen(false)}
        className="m-0 h-dvh max-h-none w-dvw max-w-none cursor-zoom-out bg-black/90"
      >
        {open && (
          <Image src={src} alt={alt} fill unoptimized className="object-contain" />
        )}
        <button
          type="button"
          aria-label="Close"
          className="absolute right-3 top-3 size-11 rounded-full bg-white text-2xl leading-none"
        >
          ×
        </button>
      </dialog>
    </>
  );
}
