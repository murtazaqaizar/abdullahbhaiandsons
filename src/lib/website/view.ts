// The Online Orders page's data. LOOK ONLY (client request 2027-01-01): orders are read
// from the website each time the page opens and are never saved here. Everything this
// page reads from the shop's database is read inside a transaction that the database
// itself has been told is READ ONLY, so a mistake in this code could not change a row.
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { lineAmount } from "@/lib/qty";
import { WebsiteError, fetchOrders, websiteOrigin, type WebsiteOrderData } from "./client";
import { pairBills, suggestProducts, tallyOrder, type Matched, type Suggestion, type Tally, type TallyBill } from "./tally";

export const RECENT_DAYS = 90;
const DAY_MS = 86_400_000;

/** Runs `work` where Postgres refuses every insert, update and delete. */
export function readOnly<T>(work: (db: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      return work(tx);
    },
    { maxWait: 10_000, timeout: 20_000 }
  );
}

/** The website's address and key come from the hosting settings, not the database. */
export function website(): { url: string; key: string } | null {
  const key = process.env.WEBSITE_ORDERS_KEY?.trim();
  const url = websiteOrigin(process.env.WEBSITE_ORDERS_URL?.trim() || "https://abdullahsons.com");
  return key && url ? { url, key } : null;
}

const BILL_SELECT = {
  id: true,
  number: true,
  status: true,
  date: true,
  notes: true,
  oldBillNo: true,
  discountPaisa: true,
  customer: { select: { name: true, phone: true, isCashCustomer: true } },
  items: { select: { productId: true, description: true, qtyMilli: true, ratePaisa: true, isSample: true } },
  payments: { select: { method: true } },
  creditNotes: { select: { items: { select: { qtyMilli: true, ratePaisa: true } } } },
} satisfies Prisma.InvoiceSelect;

export type Bill = TallyBill & { id: string; date: Date; customerName: string; text: string };

const toBill = (b: Prisma.InvoiceGetPayload<{ select: typeof BILL_SELECT }>): Bill => ({
  id: b.id,
  number: b.number,
  status: b.status,
  date: b.date,
  customerName: b.customer.name,
  customerPhone: b.customer.phone,
  isCashCustomer: b.customer.isCashCustomer,
  discountPaisa: b.discountPaisa,
  items: b.items,
  paidBy: b.payments.map((p) => p.method),
  returnedPaisa: b.creditNotes.reduce((s, c) => s + c.items.reduce((t, i) => t + lineAmount(i.qtyMilli, i.ratePaisa), 0), 0),
  // Wherever staff may have written the website order number.
  text: [b.notes, b.oldBillNo, b.customer.name, ...b.items.map((i) => i.description)].filter(Boolean).join("\n"),
});

export type Order = Omit<WebsiteOrderData, "placedAt" | "updatedAt"> & { placedAt: Date; updatedAt: Date };
export type Found = "SURE" | "LIKELY" | "NONE" | "NOT_NEEDED";
export type Row = { order: Order; found: Found; bills: Bill[]; why: string[]; maybe: Suggestion<Bill>[]; tally: Tally };
export type OurProduct = { id: string; code: string; name: string; model: string | null; brand: { name: string } | null };
export type View = { rows: Row[]; products: Map<string, OurProduct>; matches: Map<string, Matched> };

async function ordersSince(from: Date, site: { url: string; key: string }): Promise<Order[]> {
  const byRef = new Map<string, Order>();
  let next: { after: string; id: string } | null = null;
  // 200 orders a page. The limit only stops a website that never says it is done.
  for (let i = 0; i < 25; i++) {
    const page: Awaited<ReturnType<typeof fetchOrders>> = await fetchOrders(site, { from, after: next && new Date(next.after), id: next?.id });
    for (const o of page.orders) byRef.set(o.ref, { ...o, placedAt: new Date(o.placedAt), updatedAt: new Date(o.updatedAt) });
    if (!page.more || !page.next) return [...byRef.values()].sort((a, b) => b.placedAt.getTime() - a.placedAt.getTime());
    next = page.next;
  }
  throw new WebsiteError("The website has more orders than this page can read.");
}

/** Website orders of the last 90 days, each beside the bill it matches. */
export async function loadView(site: { url: string; key: string }): Promise<View> {
  const from = new Date(Date.now() - RECENT_DAYS * DAY_MS);
  const orders = await ordersSince(from, site);
  if (!orders.length) return { rows: [], products: new Map(), matches: new Map() };

  const { bills, ours, stock, matched } = await readOnly(async (db) => {
    const ours: OurProduct[] = await db.product.findMany({ select: { id: true, code: true, name: true, model: true, brand: { select: { name: true } } } });
    const items = [...new Map(orders.flatMap((o) => o.items).map((i) => [i.code, i])).values()];
    // Only a sure match counts: the two systems number their products on their own.
    const matched = [...suggestProducts(items, ours)].filter(([, s]) => s.sure).map(([code, s]) => [code, s.productId] as const);
    const bills = await db.invoice.findMany({ where: { date: { gte: new Date(from.getTime() - DAY_MS) } }, select: BILL_SELECT, orderBy: { number: "asc" } });
    const stock = await db.stockMovement.groupBy({ by: ["productId"], _sum: { qtyMilli: true }, where: { productId: { in: matched.map(([, id]) => id) } } });
    return { bills: bills.map(toBill), ours, stock, matched };
  });

  const inStock = new Map(stock.map((s) => [s.productId, s._sum.qtyMilli ?? 0]));
  const matches = new Map<string, Matched>(matched.map(([code, productId]) => [code, { productId, stockMilli: inStock.get(productId) ?? 0 }]));
  const pairs = pairBills(orders, bills, matches);
  const used = new Set(matched.map(([, id]) => id));
  return {
    matches,
    products: new Map(ours.filter((p) => used.has(p.id)).map((p) => [p.id, p])),
    rows: orders.map((order) => {
      const { sure, likely, maybe } = pairs.get(order.ref)!;
      const mine = likely ? [...sure, likely.bill] : sure;
      const live = mine.some((b) => b.status !== "VOIDED");
      const found: Found = likely ? "LIKELY" : live ? "SURE" : order.status === "CANCELLED" ? "NOT_NEEDED" : "NONE";
      return { order, found, bills: mine, why: likely?.why ?? [], maybe, tally: tallyOrder(order, mine, matches) };
    }),
  };
}

export const TABS = [
  { key: "none", label: "No bill found", has: (r: Row) => r.found === "NONE" },
  { key: "differs", label: "Differences", has: (r: Row) => r.found !== "NONE" && r.tally.conflicts.length > 0 },
  { key: "found", label: "Bill found", has: (r: Row) => r.found === "SURE" || r.found === "LIKELY" },
  { key: "cancelled", label: "Cancelled", has: (r: Row) => r.order.status === "CANCELLED" },
  { key: "all", label: "All", has: () => true },
] as const;

export function search(rows: Row[], q: string): Row[] {
  const t = q.trim().toLowerCase();
  if (!t) return rows;
  const digits = t.replace(/\D/g, "").replace(/^92/, "0");
  return rows.filter(
    ({ order: o, bills }) =>
      [o.ref, o.customerName, o.city, ...o.items.flatMap((i) => [i.code, `${i.brand} ${i.model}`])].some((x) => x.toLowerCase().includes(t)) ||
      bills.some((b) => `#${b.number}` === t || String(b.number) === t) ||
      (digits.length >= 4 && o.customerPhone.replace(/\D/g, "").replace(/^92/, "0").includes(digits))
  );
}
