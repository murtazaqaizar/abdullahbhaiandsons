import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePage } from "@/lib/guards";
import { can } from "@/lib/permissions";
import { formatPKR } from "@/lib/money";
import { MILLI, formatQty } from "@/lib/qty";
import { Badge, Button, PageHeader, Panel, PanelHeader, rowClass, tableClass, tdClass, tdNumClass, thClass, thNumClass } from "@/components/ui";
import { billTotalOf, billedByGroup, dcLabel, itemLabel } from "@/lib/website/tally";
import type { Bill } from "@/lib/website/view";
import { load } from "../load";
import { FoundBadge, PAYMENT, WEB_STATUS, when } from "../parts";

// Look only, like the list: links, no forms.
export default async function OnlineOrderPage({ params }: { params: Promise<{ ref: string }> }) {
  const user = await requirePage("onlineOrders");
  const ref = decodeURIComponent((await params).ref).toUpperCase();
  const data = await load();
  const back = (
    <Link href="/online-orders">
      <Button variant="secondary">All online orders</Button>
    </Link>
  );
  if ("message" in data) {
    return (
      <div>
        <PageHeader title={ref} action={back} />
        {data.message}
      </div>
    );
  }
  const row = data.view.rows.find((r) => r.order.ref === ref);
  if (!row) notFound();
  const { order: o, bills, tally, maybe, found, why } = row;
  const { groups } = billedByGroup(o.items, bills, data.view.matches);
  const slips = o.slips.filter((s) => !s.cancelled);

  const billLine = (b: Bill, note: string) => (
    <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0">
      <div>
        {can(user.access, "billing") ? (
          <Link href={`/billing/${b.id}/print`} className="font-mono font-medium text-accent underline">
            #{b.number}
          </Link>
        ) : (
          <span className="font-mono font-medium">#{b.number}</span>
        )}{" "}
        {b.customerName}
        <div className="text-[13px] text-ink-muted">
          {b.date.toLocaleDateString("en-PK", { timeZone: "Asia/Karachi" })}
          {b.status === "VOIDED" && " · Voided"}
          {note && ` · ${note}`}
        </div>
      </div>
      <span className={`font-mono ${b.status === "VOIDED" ? "line-through" : ""}`}>{formatPKR(billTotalOf(b))}</span>
    </li>
  );

  return (
    <div>
      <PageHeader
        title={o.ref}
        description={`Placed ${when(o.placedAt)}. For looking only.`}
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            <a href={`${data.url}/admin/orders/${encodeURIComponent(o.ref)}`} target="_blank" rel="noopener noreferrer">
              <Button variant="secondary">Open on the website</Button>
            </a>
            {back}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel>
            <PanelHeader title="Compared with the bills" action={<FoundBadge row={row} />} />
            <div className="flex flex-col items-start gap-4 p-6">
              {[...tally.conflicts.map((c) => ({ ...c, tone: "red" as const })), ...tally.notes.map((c) => ({ ...c, tone: "amber" as const }))].map((c) => (
                <p key={c.text} className="flex w-full flex-wrap gap-x-2.5 gap-y-1">
                  <Badge tone={c.tone}>{c.kind}</Badge>
                  <span className="min-w-0 flex-1 basis-60">{c.text}</span>
                </p>
              ))}
              {found === "NONE" && <p>No bill here matches this order.</p>}
              {found === "NOT_NEEDED" && <p>Cancelled on the website, so it needs no bill.</p>}
              {(found === "SURE" || found === "LIKELY") && !tally.conflicts.length && <p>The bill has the same items, prices and total as the website order.</p>}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Items" />
            <div className="tablewrap">
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th className={thClass}>On the website</th>
                    <th className={thClass}>Here</th>
                    <th className={thNumClass}>In stock</th>
                    <th className={thNumClass}>Ordered</th>
                    <th className={thNumClass}>Billed</th>
                    <th className={thNumClass}>Price</th>
                  </tr>
                </thead>
                <tbody>
                  {o.items.map((i, n) => {
                    const match = data.view.matches.get(i.code);
                    const p = match && data.view.products.get(match.productId);
                    const g = groups.find((x) => x.items.includes(i))!;
                    return (
                      <tr key={n} className={rowClass}>
                        <td className={tdClass} data-label="On the website">
                          {itemLabel(i)}
                          <div className="text-[13px] text-ink-muted">
                            <span className="font-mono">{i.code}</span> · {i.name}
                          </div>
                        </td>
                        <td className={tdClass} data-label="Here">
                          {p ? (
                            <>
                              {[p.brand?.name, p.model].filter(Boolean).join(" ") || p.name}
                              <div className="text-[13px] text-ink-muted">
                                <span className="font-mono">{p.code}</span> · {p.name}
                              </div>
                            </>
                          ) : (
                            <span className="text-ink-muted">No sure match</span>
                          )}
                        </td>
                        <td className={tdNumClass} data-label="In stock">
                          {match ? formatQty(match.stockMilli) : "—"}
                        </td>
                        <td className={tdNumClass} data-label="Ordered">
                          {formatQty(i.qty * MILLI)}
                        </td>
                        <td className={tdNumClass} data-label="Billed">
                          {/* Two website items can be one product here: their billed quantity is shared. */}
                          {formatQty(g.billedMilli)}
                          {g.items.length > 1 && <span className="text-[13px] text-ink-muted"> of {formatQty(g.orderedMilli)} together</span>}
                        </td>
                        <td className={tdNumClass} data-label="Price">
                          {formatPKR(i.unitPricePaisa)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <dl className="ml-auto grid max-w-sm grid-cols-[1fr_auto] gap-x-6 gap-y-1 px-6 py-4 text-[15px]">
              <dt className="text-ink-muted">Items</dt>
              <dd className="text-right font-mono">{formatPKR(o.subtotalPaisa)}</dd>
              <dt className="text-ink-muted">Delivery</dt>
              <dd className="text-right font-mono">{o.shippingPaisa ? formatPKR(o.shippingPaisa) : "Free"}</dd>
              <dt className="font-semibold">Order total</dt>
              <dd className="text-right font-mono font-semibold">{formatPKR(o.totalPaisa)}</dd>
            </dl>
          </Panel>

          {bills.length + maybe.length > 0 && (
            <Panel>
              <PanelHeader title={bills.length ? "Bills" : "These bills may be this order"} />
              <ul className="divide-y divide-line p-6">
                {bills.map((b) => billLine(b, why.length && b.status !== "VOIDED" ? why.join(", ") : b.status === "VOIDED" ? "" : "has the order number"))}
                {maybe.map((m) => billLine(m.bill, m.why.join(", ")))}
              </ul>
            </Panel>
          )}
        </div>

        <aside className="grid content-start gap-6 md:grid-cols-2 xl:grid-cols-1">
          <Panel>
            <PanelHeader title="Customer" />
            <div className="flex flex-col gap-1 p-6 text-[15px]">
              <span className="font-medium">{o.customerName}</span>
              {o.customerPhone ? <span className="font-mono">{o.customerPhone}</span> : <span className="text-ink-muted">The website hides customer details from this software.</span>}
              <span>{o.fulfilment === "PICKUP" ? "Collects from the shop" : [o.address, o.city].filter(Boolean).join(", ")}</span>
              {o.note && (
                <p className="mt-2 rounded-control bg-warn-soft p-3">
                  <span className="font-medium">Customer note:</span> {o.note}
                </p>
              )}
            </div>
          </Panel>
          <Panel>
            <PanelHeader title="On the website" />
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 p-6 text-[15px]">
              <dt className="text-ink-muted">Status</dt>
              <dd>{WEB_STATUS[o.status] ?? o.status}</dd>
              <dt className="text-ink-muted">Payment</dt>
              <dd>{PAYMENT[o.payment] ?? o.payment}</dd>
              <dt className="text-ink-muted">DC slips</dt>
              <dd>
                {slips.length
                  ? slips.map((s) => (
                      <div key={s.number}>
                        <span className="font-mono">{dcLabel(s.number)}</span>, {s.items.reduce((t, i) => t + i.qty, 0)} pcs, {when(new Date(s.madeAt))}
                      </div>
                    ))
                  : "None"}
              </dd>
              <dt className="text-ink-muted">Changed</dt>
              <dd>{when(o.updatedAt)}</dd>
            </dl>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
