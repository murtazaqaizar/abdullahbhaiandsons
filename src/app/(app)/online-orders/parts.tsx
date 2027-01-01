import { Badge, Panel } from "@/components/ui";
import type { Row } from "@/lib/website/view";

export const WEB_STATUS: Record<string, string> = {
  PENDING: "New, not confirmed",
  CONFIRMED: "Confirmed",
  READY: "Ready for pickup",
  DISPATCHED: "Dispatched",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};
export const PAYMENT: Record<string, string> = { COD: "Cash on delivery", BANK: "Bank transfer", PAY_AT_PICKUP: "Pay at pickup" };

/** Pakistan time whatever clock the server runs on. */
export const when = (d: Date) => d.toLocaleString("en-PK", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Karachi" });

export function FoundBadge({ row }: { row: Row }) {
  const differs = row.tally.conflicts.length > 0;
  if (row.found === "NONE") return <Badge tone={row.tally.late ? "red" : "amber"}>{row.tally.late ? "No bill found, late" : "No bill found"}</Badge>;
  if (row.found === "NOT_NEEDED") return <Badge>Not needed</Badge>;
  if (row.found === "LIKELY") return <Badge tone={differs ? "amber" : "green"}>{differs ? "Probably billed, different" : "Probably billed"}</Badge>;
  return <Badge tone={differs ? "red" : "green"}>{differs ? "Billed, different" : "Billed"}</Badge>;
}

/** Shown in place of the orders when they can't be read. */
export function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Panel>
      <div className="flex max-w-[65ch] flex-col gap-2 p-6">
        <h2 className="font-semibold">{title}</h2>
        {children}
      </div>
    </Panel>
  );
}
