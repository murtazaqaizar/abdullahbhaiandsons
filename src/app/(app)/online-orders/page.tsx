import Link from "next/link";
import { requirePage } from "@/lib/guards";
import { formatPKR } from "@/lib/money";
import { Badge, EmptyState, PageHeader, Panel, rowClass, tableClass, tdClass, tdNumClass, thClass, thNumClass } from "@/components/ui";
import { Pagination, SearchBar } from "@/components/list-controls";
import { RECENT_DAYS, TABS, search } from "@/lib/website/view";
import { load } from "./load";
import { FoundBadge, PAYMENT, WEB_STATUS, when } from "./parts";

const PAGE_SIZE = 25;

// Show only, for everyone, the owner included: no button or form here saves anything, and
// nothing leads to a page that does. The search is a plain link.
export default async function OnlineOrdersPage({ searchParams }: { searchParams: Promise<{ q?: string; tab?: string; page?: string }> }) {
  await requirePage("onlineOrders");
  const sp = await searchParams;
  const header = (
    <PageHeader
      title="Online Orders"
      description={`Website orders of the last ${RECENT_DAYS} days, and the bill each one matches. This page is for looking only: nothing here changes a bill, stock or money.`}
    />
  );
  const data = await load();
  if ("message" in data) {
    return (
      <div>
        {header}
        {data.message}
      </div>
    );
  }

  const tab = TABS.find((t) => t.key === sp.tab) ?? TABS[0];
  const q = (sp.q ?? "").slice(0, 60);
  const all = search(data.view.rows, q);
  const rows = all.filter(tab.has);
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const href = (key: string) => `/online-orders?${new URLSearchParams({ tab: key, ...(q ? { q } : {}) })}`;

  return (
    <div>
      {header}
      <Panel>
        <SearchBar action="/online-orders" q={q} placeholder="Order no., item, city or bill no.">
          <input type="hidden" name="tab" value={tab.key} />
        </SearchBar>
        <nav aria-label="Filter" className="flex flex-wrap gap-x-6 border-b border-line px-4 md:px-6">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={href(t.key)}
              aria-current={t.key === tab.key ? "page" : undefined}
              className={`-mb-px border-b-2 py-2.5 text-[15px] font-medium ${t.key === tab.key ? "border-accent text-ink" : "border-transparent text-ink-muted hover:text-ink"}`}
            >
              {t.label} <span className="font-mono text-[13px] text-ink-muted">{all.filter(t.has).length}</span>
            </Link>
          ))}
        </nav>
        {rows.length === 0 ? (
          <EmptyState>{!all.length ? "No website orders found." : tab.key === "none" ? "Every website order matches a bill." : tab.key === "differs" ? "No differences." : "No orders here."}</EmptyState>
        ) : (
          <div className="tablewrap">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Order</th>
                  <th className={thClass}>Customer</th>
                  <th className={thClass}>On the website</th>
                  <th className={thClass}>In the software</th>
                  <th className={thNumClass}>Order total</th>
                  <th className={thNumClass}>Billed</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((row) => {
                  const { order: o, bills, tally, maybe } = row;
                  return (
                    <tr key={o.ref} className={rowClass}>
                      <td className={tdClass} data-label="Order">
                        <Link href={`/online-orders/${o.ref}`} className="whitespace-nowrap font-mono font-medium text-accent underline">
                          {o.ref}
                        </Link>
                        <div className="text-[13px] text-ink-muted">{when(o.placedAt)}</div>
                      </td>
                      <td className={tdClass} data-label="Customer">
                        {o.customerName}
                        <div className="text-[13px] text-ink-muted">{o.fulfilment === "PICKUP" ? "Pickup" : o.city}</div>
                      </td>
                      <td className={tdClass} data-label="On the website">
                        <Badge tone={o.status === "CANCELLED" ? "red" : o.status === "COMPLETED" ? "green" : "neutral"}>{WEB_STATUS[o.status] ?? o.status}</Badge>
                        <div className="mt-1 text-[13px] text-ink-muted">{PAYMENT[o.payment] ?? o.payment}</div>
                      </td>
                      <td className={tdClass} data-label="In the software">
                        <FoundBadge row={row} />
                        {tally.conflicts.length > 0 && (
                          <div className="mt-1 max-w-[46ch] text-[13px] text-bad">
                            {tally.conflicts[0].text}
                            {tally.conflicts.length > 1 && ` +${tally.conflicts.length - 1} more`}
                          </div>
                        )}
                        {maybe.length > 0 && <div className="mt-1 text-[13px] text-ink-muted">Maybe {maybe.map((m) => `#${m.bill.number}`).join(", ")}</div>}
                      </td>
                      <td className={tdNumClass} data-label="Order total">
                        {formatPKR(o.totalPaisa)}
                      </td>
                      <td className={tdNumClass} data-label="Billed">
                        {tally.billedPaisa ? formatPKR(tally.billedPaisa) : "—"}
                        {bills.length > 0 && <div className="text-[13px] text-ink-muted">{bills.map((b) => `#${b.number}${b.status === "VOIDED" ? " (void)" : ""}`).join(", ")}</div>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Pagination basePath="/online-orders" page={page} pageSize={PAGE_SIZE} total={rows.length} params={{ q, tab: tab.key }} />
      <p className="mt-4 max-w-[75ch] text-[13px] text-ink-muted">
        &ldquo;Probably billed&rdquo; means a bill has about the same items, total and date. To make it certain, write the website order number in an extra line on
        the bill, for example &ldquo;Delivery ABS-2026-1234&rdquo;.
      </p>
    </div>
  );
}
