"use client";

import { useActionState, useState } from "react";
import { voidInvoice } from "./actions";
import { Button, Input } from "@/components/ui";
import { formatPKR } from "@/lib/money";

// `outsidePaidPaisa`: money the bill paid out for outside items; voiding puts it back.
export function VoidButton({ invoiceId, number, outsidePaidPaisa = 0 }: { invoiceId: string; number: number; outsidePaidPaisa?: number }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    async (_p: { ok: boolean; error?: string }, fd: FormData) => voidInvoice(fd),
    { ok: false }
  );

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-bad underline hover:text-bad"
      >
        Void
      </button>
    );
  }

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-1">
      <input type="hidden" name="invoiceId" value={invoiceId} />
      <Input name="reason" placeholder={`Reason for voiding #${number}`} className="w-44" required />
      <Button type="submit" variant="danger" disabled={pending} className="px-3 py-1.5">
        {pending ? "…" : "Confirm"}
      </Button>
      <button type="button" onClick={() => setOpen(false)} className="px-2 text-sm text-ink-muted">
        Cancel
      </button>
      {outsidePaidPaisa > 0 && (
        <span className="basis-full text-[13px] text-warn">
          This bill took {formatPKR(outsidePaidPaisa)} out of Cash or Bank for items bought from outside. Voiding puts that
          money back. If you really spent it, enter it again on the Purchases or Expenses page.
        </span>
      )}
      {state.error && <span className="text-[13px] text-bad">{state.error}</span>}
    </form>
  );
}
