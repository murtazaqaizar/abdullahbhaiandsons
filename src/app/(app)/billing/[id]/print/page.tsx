import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PRODUCT_BRAND } from "@/lib/products";
import { productDetails } from "@/lib/product-label";
import { docTitle } from "@/lib/doc-title";
import { requirePage } from "@/lib/guards";
import { can } from "@/lib/permissions";
import { formatPKR } from "@/lib/money";
import { formatQtyUnit } from "@/lib/qty";
import { discountLabel, docTotal, getLaterPaidByInvoice, isBounced, lineTotal, sumLines, sumPaid, PAYMENTS_WITH_CHEQUE } from "@/lib/receivables";
import { getBusinessSettings } from "@/lib/settings";
import { contactLine, dateFieldOf, drawsTextHeader } from "@/lib/letterhead";
import { PrintSheet } from "@/components/print-sheet";
import { PrintButton } from "@/components/print-button";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { Panel } from "@/components/ui";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await prisma.invoice.findUnique({ where: { id }, select: { number: true, customer: true } });
  return docTitle("Bill", String(inv?.number ?? ""), inv?.customer);
}

export default async function InvoicePrintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePage("billing");
  const canOpenAccount = can(user.access, "customers");
  const { id } = await params;

  const settings = await getBusinessSettings();

  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: { customer: true, items: { include: { product: { include: PRODUCT_BRAND }, color: { select: { name: true } } } },
      payments: PAYMENTS_WITH_CHEQUE,
      // Later payments the customer said were for this bill (client request
      // 2026-12-12: "which bill this payment came against").
      allocations: {
        include: { payment: PAYMENTS_WITH_CHEQUE },
        orderBy: { payment: { date: "asc" } },
      },
    },
  });
  if (!invoice) notFound();

  // Lines, less the whole-bill discount (shown only when there is one).
  const subtotal = sumLines(invoice.items);
  const total = docTotal(invoice);

  const paid = sumPaid(invoice.payments);
  // Paid on the customer's account after the bill was made, applied oldest bill
  // first. A voided bill is not a charge, so nothing is applied to it.
  const paidLater =
    invoice.status === "ACTIVE"
      ? ((await getLaterPaidByInvoice([invoice.customerId])).get(invoice.id) ?? 0)
      : 0;
  // A record-only old bill charges nobody, so it shows no balance.
  const record = invoice.status === "RECORD";
  const owing = record ? 0 : total - paid - paidLater;

  // Payments received against this bill, for the panel under the sheet. Every
  // payment counts here except a bounced cheque, the same rule as the balance
  // above. What "Paid later" holds beyond these came from an advance or
  // a return on the account, which settles the oldest bills first.
  const linkedPaid = invoice.status === "ACTIVE" ? invoice.allocations.reduce((s, a) => s + (isBounced(a.payment) ? 0 : a.amountPaisa), 0) : 0;
  const fromAccount = Math.max(0, paidLater - linkedPaid);
  const method = (m: string) => m.charAt(0) + m.slice(1).toLowerCase().replace(/_/g, " ");
  const shortDate = (d: Date) => d.toLocaleDateString("en-PK", { timeZone: "Asia/Karachi" });

  const waText = `Assalam-o-Alaikum ${invoice.customer.name}, here is your invoice #${invoice.number} from ${settings.name} for ${formatPKR(total)}${
    owing > 0 ? ` (balance ${formatPKR(owing)})` : ""
  }. JazakAllah.`;

  return (
    <div>
      <div className="no-print mb-4 flex items-center justify-between gap-2">
        <a href="/billing" className="text-sm text-ink-muted underline hover:text-ink">
          ← Back to billing
        </a>
        <div className="flex items-center gap-2">
          <WhatsAppButton phone={invoice.customer.phone} text={waText} />
          <PrintButton label="Print / Save as PDF" />
        </div>
      </div>

      <PrintSheet settings={settings} documentDate={invoice.date}>
        {/* Header */}
        <div className="flex items-start justify-between border-b border-line-strong pb-4">
          {drawsTextHeader(settings) ? (
            <div>
              <h1 className="text-xl font-bold">{settings.name}</h1>
              <p className="text-xs text-ink-muted">{settings.tagline}</p>
              <p className="mt-1 text-xs text-ink-muted">
                {contactLine(settings)}
              </p>
            </div>
          ) : (
            // The letterhead already carries the shop name; printing it
            // twice looks like a mistake. The spacer keeps the layout.
            <div />
          )}
          <div className="text-right">
            <p className="text-lg font-semibold">INVOICE</p>
            <p className="text-sm">#{invoice.number}</p>
            {invoice.isOld && invoice.oldBillNo && (
              <p className="text-xs text-ink-muted">Old bill no. {invoice.oldBillNo}</p>
            )}
            {/* The letterhead has its own Date rule; printing a second date
                here would just contradict it. */}
            {!dateFieldOf(settings) && (
              <p className="text-xs text-ink-muted">
                {invoice.date.toLocaleDateString("en-PK", {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
              </p>
            )}
          </div>
        </div>

        {/* Bill to */}
        <div className="mt-4 flex justify-between text-sm">
          <div>
            <p className="text-ink-muted">Bill to</p>
            <p className="font-medium">{invoice.customer.name}</p>
            {invoice.customer.phone && (
              <p className="text-ink-muted">{invoice.customer.phone}</p>
            )}
          </div>
          <div className="text-right">
            <p className="text-ink-muted">Payment</p>
            {record ? (
              <p className="font-medium">—</p>
            ) : invoice.payments.length === 0 ? (
              <p className="font-medium">CREDIT</p>
            ) : (
              invoice.payments.map((p) => (
                <p key={p.id} className="font-medium">
                  {p.method} {formatPKR(p.amountPaisa)}
                  {isBounced(p) && " (bounced)"}
                </p>
              ))
            )}
          </div>
        </div>

        {invoice.status === "VOIDED" && (
          <p className="mt-4 border border-bad/40 bg-bad-soft px-3 py-2 text-center text-sm font-bold tracking-widest text-bad">
            VOIDED{invoice.voidReason ? ` — ${invoice.voidReason}` : ""}
          </p>
        )}

        {/* Items */}
        <table className="mt-6 w-full text-sm">
          <thead>
            <tr className="border-b border-line-strong text-left text-ink-muted">
              <th className="py-2">Item</th>
              <th className="py-2 text-right font-mono">Qty</th>
              <th className="py-2 text-right font-mono">Rate</th>
              <th className="py-2 text-right font-mono">Amount</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((it) => (
              <tr key={it.id} className="border-b border-line">
                <td className="py-2">
                  <span className="font-medium">{it.product?.name ?? it.description}</span>{" "}
                  {it.product && (
                    <span className="text-ink-muted">
                      {productDetails(it.product, it.color?.name)}
                    </span>
                  )}
                  {it.isSample && (
                    <span className="ml-1 text-xs font-medium text-ok">(free sample)</span>
                  )}
                </td>
                <td className="py-2 text-right font-mono">
                  {formatQtyUnit(it.qtyMilli, it.unit)}
                </td>
                <td className="py-2 text-right font-mono">
                  {it.isSample ? "—" : formatPKR(it.ratePaisa)}
                </td>
                <td className="py-2 text-right font-mono">
                  {it.isSample ? "Free" : formatPKR(lineTotal(it))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Total: moves to the next sheet whole, never split across two. */}
        <div className="mt-4 flex break-inside-avoid justify-end">
          <div className="w-64 space-y-1 text-sm">
            {invoice.discountPaisa > 0 && (
              <>
                <div className="flex justify-between border-t border-line-strong pt-2">
                  <span>Subtotal</span>
                  <span>{formatPKR(subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Discount ({discountLabel(invoice.discountBps)})</span>
                  <span>− {formatPKR(invoice.discountPaisa)}</span>
                </div>
              </>
            )}
            <div className="flex justify-between border-t border-line-strong pt-2 text-base font-semibold">
              <span>Total</span>
              <span>{formatPKR(total)}</span>
            </div>
            {paid > 0 && (
              <div className="flex justify-between text-ink-muted">
                <span>{paidLater > 0 ? "Paid at billing" : "Paid"}</span>
                <span>{formatPKR(paid)}</span>
              </div>
            )}
            {paidLater > 0 && (
              <div className="flex justify-between text-ink-muted">
                <span>Paid later</span>
                <span>{formatPKR(paidLater)}</span>
              </div>
            )}
            {owing <= 0 && paidLater > 0 && (
              <div className="flex justify-between font-semibold text-ink">
                <span>Balance</span>
                <span>Fully paid</span>
              </div>
            )}
            {owing > 0 && (
              <div className="flex justify-between font-semibold text-ink">
                <span>Balance (credit)</span>
                <span>{formatPKR(owing)}</span>
              </div>
            )}
          </div>
        </div>

        {invoice.notes && (
          <p className="mt-6 text-xs text-ink-muted">Note: {invoice.notes}</p>
        )}
        <p className="mt-8 text-center text-xs text-ink-faint print:mt-2">
          Thank you for your business.
        </p>
      </PrintSheet>

      {/* Voided and record-only bills charge nobody, so nothing is owed on them. */}
      {invoice.status === "ACTIVE" && (
        <div id="payments" className="no-print mt-6">
          <Panel>
            <div className="px-4 py-4 md:px-6">
              <h2 className="text-sm font-semibold text-ink">Payments received against this bill</h2>
              <p className="mt-0.5 text-[13px] text-ink-muted">
                Shown here only — the printed bill shows the totals.
                {canOpenAccount && (
                  <>
                    {" "}
                    <Link href={`/customers/${invoice.customerId}`} className="text-accent hover:underline">
                      {invoice.customer.name}&rsquo;s account
                    </Link>{" "}
                    has every payment.
                  </>
                )}
              </p>
              {invoice.payments.length === 0 && invoice.allocations.length === 0 && fromAccount === 0 ? (
                <p className="mt-3 text-[15px] text-ink-muted">Nothing received against this bill yet.</p>
              ) : (
                <table className="mt-3 w-full text-[14px]">
                  <thead>
                    <tr className="text-left text-[12px] text-ink-muted">
                      <th className="py-1 pr-3 font-medium">Date</th>
                      <th className="py-1 pr-3 font-medium">How</th>
                      <th className="py-1 pr-3 font-medium">Details</th>
                      <th className="py-1 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {invoice.payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-1.5 pr-3 whitespace-nowrap">{shortDate(invoice.date)}</td>
                        <td className="py-1.5 pr-3">{method(p.method)}</td>
                        <td className="py-1.5 pr-3">
                          Paid when the bill was made
                          {p.cheque && ` · cheque ${p.cheque.number}${isBounced(p) ? " (bounced, not counted)" : ""}`}
                        </td>
                        <td className="py-1.5 text-right font-mono">{formatPKR(p.amountPaisa)}</td>
                      </tr>
                    ))}
                    {invoice.allocations.map((a) => (
                      <tr key={a.id}>
                        <td className="py-1.5 pr-3 whitespace-nowrap">{shortDate(a.payment.date)}</td>
                        <td className="py-1.5 pr-3">{method(a.payment.method)}</td>
                        <td className="py-1.5 pr-3">
                          Payment received for this bill
                          {a.payment.amountPaisa !== a.amountPaisa && ` (part of ${formatPKR(a.payment.amountPaisa)})`}
                          {a.payment.cheque && ` · cheque ${a.payment.cheque.number}${isBounced(a.payment) ? " (bounced, not counted)" : ""}`}
                          {a.payment.note && a.payment.note !== "Payment received" && ` · ${a.payment.note}`}
                        </td>
                        <td className="py-1.5 text-right font-mono">{formatPKR(a.amountPaisa)}</td>
                      </tr>
                    ))}
                    {fromAccount > 0 && (
                      <tr>
                        <td className="py-1.5 pr-3 text-ink-muted">—</td>
                        <td className="py-1.5 pr-3 text-ink-muted">Account</td>
                        <td className="py-1.5 pr-3">From an advance or return on the account (settles the oldest bills first)</td>
                        <td className="py-1.5 text-right font-mono">{formatPKR(fromAccount)}</td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="font-semibold">
                      <td colSpan={3} className="pt-2">
                        {owing > 0 ? "Still owing" : "Fully paid"}
                      </td>
                      <td className="pt-2 text-right font-mono">{owing > 0 ? formatPKR(owing) : formatPKR(paid + paidLater)}</td>
                    </tr>
                  </tfoot>
                </table>
              )}
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}
