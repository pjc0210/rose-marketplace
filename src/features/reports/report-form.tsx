"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { TextArea } from "@/components/ui/field";
import { reportListing } from "./actions";

type Props = { listingId: string; alreadyReported: boolean };

export function ReportForm({ listingId, alreadyReported }: Props) {
  const [state, action, pending] = useActionState(reportListing.bind(null, listingId), {
    sent: alreadyReported,
  });

  if (state.sent) {
    return (
      <p role="status" className="text-sm text-stone-700">
        You reported this listing. An admin will review it.
      </p>
    );
  }

  return (
    <details>
      <summary className="w-fit cursor-pointer py-2 text-sm text-stone-700 underline">
        Report this listing
      </summary>
      <form action={action} className="mt-2 flex flex-col gap-3">
        <TextArea
          id="reason"
          name="reason"
          label="What's wrong with it?"
          hint="Only admins see this. The seller isn't told who reported them."
          maxLength={500}
          rows={3}
          required
        />
        <ErrorMessage>{state.error}</ErrorMessage>
        <Button disabled={pending}>{pending ? "Sending…" : "Send report"}</Button>
      </form>
    </details>
  );
}
