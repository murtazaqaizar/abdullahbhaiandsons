/**
 * The Online Orders page: it pairs website orders with the right bills, and it can't
 * change anything. The second part is checked three ways: the database refuses every
 * change made where the page reads, a full copy of the data is the same after the page
 * has loaded, and the page's code holds nothing that saves.
 *
 *   npm run verify:online-orders-view
 *
 * Plays the website itself, on a port of this computer. It writes its own records and
 * removes them at the end. LOCAL DATABASE ONLY.
 */
import "dotenv/config";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

const url = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
if (!["localhost", "127.0.0.1", "::1"].includes(new URL(url!).hostname)) {
  console.error("verify:online-orders-view only runs against a local database. Set TEST_DATABASE_URL to one.");
  process.exit(1);
}
process.env.DATABASE_URL = url;

const { prisma } = await import("../src/lib/prisma.js");
const { loadView, readOnly, search, websiteUrl, TABS } = await import("../src/lib/website/view.js");
const { refsIn } = await import("../src/lib/website/tally.js");

let failed = 0;
const check = (name: string, ok: boolean, got?: unknown) => {
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok || got === undefined ? "" : ` (got ${JSON.stringify(got)})`}`);
};

/** One fingerprint of every row in every table. */
async function fingerprint(): Promise<string> {
  const tables = await prisma.$queryRaw<{ t: string }[]>`SELECT table_name AS t FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY 1`;
  const all = createHash("sha256");
  for (const { t } of tables) {
    const [r] = await prisma.$queryRawUnsafe<{ h: string | null }[]>(`SELECT md5(string_agg(x::text, '|' ORDER BY x::text)) AS h FROM "${t}" x`);
    all.update(`${t}:${r.h}\n`);
  }
  return all.digest("hex");
}

// --- The pretend website ---------------------------------------------------
const tag = `OV${Date.now().toString(36).toUpperCase()}`;
const PASS = "test-pass-of-the-pretend-website";
const now = Date.now();
const DAY = 86_400_000;
const at = (daysAgo: number) => new Date(now - daysAgo * DAY);
type Item = { code: string; brand: string; model: string; name: string; qty: number; unitPricePaisa: number };
const item = (model: string, qty: number, rupees: number): Item => ({ code: `WEB-${model}`, brand: tag, model, name: "Drill", qty, unitPricePaisa: rupees * 100 });
const order = (n: number, daysAgo: number, items: Item[], more: Record<string, unknown> = {}) => {
  const sub = items.reduce((s, i) => s + i.qty * i.unitPricePaisa, 0);
  const ship = (more.shippingPaisa as number) ?? 0;
  return {
    ref: `ABS-2026-${n}`, status: "CONFIRMED", fulfilment: "DELIVERY", payment: "COD", customerName: `Customer ${n}`, customerPhone: "", city: "Karachi", address: "", note: "",
    subtotalPaisa: sub, shippingPaisa: ship, totalPaisa: sub + ship, placedAt: at(daysAgo).toISOString(), updatedAt: at(daysAgo).toISOString(), items, slips: [], ...more,
  };
};
const A = `${tag}A`, B = `${tag}B`, C = `${tag}C`;
const orders = [
  order(9001, 5, [item(A, 2, 1000)], { shippingPaisa: 25000 }), // bill names the number, and is different
  order(9002, 4, [item(B, 1, 3000)]), // same items and total: probably
  order(9003, 3, [item(B, 1, 3000)]), // the same again, but there is only one such bill
  order(9004, 2, [item(C, 7, 500)], { status: "CANCELLED" }), // cancelled, no bill
  order(9005, 2, [item(C, 9, 500)]), // not billed, and not enough stock
  order(9006, 6, [item(A, 1, 1000)], { status: "CANCELLED" }), // cancelled, but its bill still counts
  order(9007, 1, [item(A, 3, 1000)]), // only its total matches some bill: maybe
];
const asked: { method?: string; path?: string }[] = [];
let answer: "ok" | "broken" = "ok";
const server = createServer((req, res) => {
  asked.push({ method: req.method, path: req.url });
  const send = (code: number, body: unknown) => void res.writeHead(code, { "content-type": "application/json" }).end(JSON.stringify(body));
  if (req.headers.authorization !== `Bearer ${PASS}`) return send(401, { error: "Refused." });
  if (answer === "broken") return send(200, { orders: [{ ref: 1 }] });
  // Two orders a page, so reading on is tested too.
  const q = new URL(req.url!, "http://x").searchParams;
  const start = q.get("id") ? Number(q.get("id")) : 0;
  const page = orders.slice(start, start + 2);
  send(200, { orders: page, more: start + 2 < orders.length, next: page.length ? { after: at(0).toISOString(), id: String(start + 2) } : null });
});
await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
const site = { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, pass: PASS };

// --- The shop's side -------------------------------------------------------
const ids = { products: [] as string[], bills: [] as string[], customer: "", brand: "" };
try {
  ids.brand = (await prisma.brand.create({ data: { name: tag } })).id;
  ids.customer = (await prisma.customer.create({ data: { name: `${tag} buyer` } })).id;
  const product = async (model: string, stock: number) => {
    const p = await prisma.product.create({ data: { code: `${tag}-${model}`, name: "Drill", model, brandId: ids.brand } });
    ids.products.push(p.id);
    await prisma.stockMovement.create({ data: { productId: p.id, type: "ADJUST", qtyMilli: stock * 1000 } });
    return p.id;
  };
  const [a, b] = [await product(A, 50), await product(B, 50), await product(C, 4)];
  const bill = async (daysAgo: number, lines: { productId?: string; description?: string; qty: number; rupees: number }[]) => {
    const i = await prisma.invoice.create({
      data: { customerId: ids.customer, date: at(daysAgo), items: { create: lines.map((l) => ({ productId: l.productId, description: l.description, qtyMilli: l.qty * 1000, ratePaisa: l.rupees * 100 })) } },
    });
    ids.bills.push(i.id);
    return i.number;
  };
  const named = await bill(4, [{ productId: a, qty: 1, rupees: 1000 }, { description: "Delivery abs 2026 9001", qty: 1, rupees: 250 }]);
  const same = await bill(4, [{ productId: b, qty: 1, rupees: 3000 }]);
  const stillCounts = await bill(6, [{ productId: a, qty: 1, rupees: 1000 }, { description: "ABS-2026-9006", qty: 1, rupees: 0 }]);
  const totalOnly = await bill(1, [{ description: "Spanner set", qty: 1, rupees: 3000 }]);

  const before = await fingerprint();
  const { rows } = await loadView(site);
  const of = (n: number) => rows.find((r) => r.order.ref === `ABS-2026-${n}`)!;
  const numbers = (n: number) => of(n).bills.map((x) => x.number);

  console.log("\nPairing orders with bills");
  check("every page of orders is read", rows.length === orders.length, rows.length);
  check("a bill that names the order number is sure", of(9001).found === "SURE" && numbers(9001)[0] === named, [of(9001).found, numbers(9001)]);
  check("its missing item is a difference", of(9001).tally.conflicts.some((c) => c.kind === "Items" && /ordered 2, billed 1/.test(c.text)), of(9001).tally.conflicts);
  check("its delivery line agrees", !of(9001).tally.conflicts.some((c) => c.kind === "Delivery"), of(9001).tally.conflicts);
  const two = [of(9002), of(9003)];
  check("same items and total is probably billed", two.filter((r) => r.found === "LIKELY" && r.bills[0].number === same).length === 1, two.map((r) => r.found));
  check("one bill is not used for two orders", two.filter((r) => r.found === "NONE").length === 1, two.map((r) => r.found));
  check("a cancelled order with no bill needs none", of(9004).found === "NOT_NEEDED" && !of(9004).tally.conflicts.length, of(9004).found);
  check("a cancelled order whose bill still counts is a difference", of(9006).bills[0]?.number === stillCounts && of(9006).tally.conflicts.some((c) => c.kind === "Cancelled"), of(9006));
  check("an order with no bill says so, and shows short stock", of(9005).found === "NONE" && of(9005).tally.conflicts.some((c) => c.kind === "Stock"), of(9005).tally.conflicts);
  check("a bill with only the same total is not called billed", of(9007).found === "NONE" && of(9007).maybe.some((m) => m.bill.number === totalOnly), [of(9007).found, of(9007).maybe.map((m) => m.bill.number)]);
  check("the tabs count right", TABS.map((t) => rows.filter(t.has).length).join() === "3,2,3,2,7", TABS.map((t) => rows.filter(t.has).length));
  check("search finds an order number, an item and a bill number", search(rows, "2026-9004").length === 1 && search(rows, C).length === 2 && search(rows, `#${named}`).length === 1);
  check("order numbers are found in text", refsIn("Delivery abs 2026 1234, ABS-2026-00012 x").join() === "ABS-2026-1234,ABS-2026-00012" && !refsIn("abs 12 34").length);

  console.log("\nNothing can change");
  check("all the data is the same after the page has loaded", (await fingerprint()) === before);
  check("the website was only read", asked.length > 0 && asked.every((r) => r.method === "GET" && r.path!.startsWith("/api/software/orders?")), asked[0]);
  const refused = async (name: string, work: Parameters<typeof readOnly>[0]) => {
    const message = await readOnly(work).then(() => "it was saved", (e: Error) => e.message);
    check(`the database refuses to ${name}`, /read-only transaction/.test(message), message.slice(0, 200));
  };
  await refused("change a bill", (db) => db.invoice.update({ where: { id: ids.bills[0] }, data: { discountPaisa: 1 } }));
  await refused("void every bill", (db) => db.invoice.updateMany({ data: { status: "VOIDED" } }));
  await refused("add stock", (db) => db.stockMovement.create({ data: { productId: a, type: "ADJUST", qtyMilli: 1000 } }));
  await refused("delete a product", (db) => db.product.deleteMany({ where: { id: a } }));
  await refused("add a customer", (db) => db.customer.create({ data: { name: randomUUID() } }));
  await refused("change a balance with plain SQL", (db) => db.$executeRaw`UPDATE "MoneyAccount" SET "name" = "name" || 'x'`);
  await refused("drop a table", (db) => db.$executeRawUnsafe(`DROP TABLE "InvoicePayment"`));
  check("all the data is still the same after trying", (await fingerprint()) === before);
  await prisma.customer.update({ where: { id: ids.customer }, data: { name: `${tag} buyer 2` } });
  check("the rest of the software can still save", (await fingerprint()) !== before);

  const dirs = ["../src/lib/website/", "../src/app/(app)/online-orders/", "../src/app/(app)/online-orders/[ref]/"];
  const code = dirs.flatMap((d) => readdirSync(new URL(d, import.meta.url)).filter((f) => /\.tsx?$/.test(f)).map((f) => ({ f, text: readFileSync(new URL(d + f, import.meta.url), "utf8") })));
  const saves = code.filter(({ text }) => /["']use (server|client)["']|<form|formAction|onClick|\.(create|update|delete|upsert)(Many)?\(|method:\s*["']|revalidate/.test(text)).map((x) => x.f);
  check("the page's code holds nothing that saves", code.length === 7 && !saves.length, { files: code.length, saves });
  const away = code.flatMap(({ f, text }) => [...text.matchAll(/href=(\{?["'`][^"'`]*|\{[^}]*\})/g)].map((m) => `${f} ${m[1]}`)).filter((h) => !/online-orders|href\(t\.key\)/.test(h));
  check("nothing on the page leads anywhere else", !away.length && !code.some(({ text }) => /<a\s/.test(text)), away);
  const direct = code.filter(({ f, text }) => (f === "view.ts" ? text.replace("return prisma.$transaction(", "") : text).match(/\bprisma\./)).map((x) => x.f);
  check("it reads the database only where changes are refused", !direct.length, direct);

  console.log("\nWhen the website can't be read");
  const says = async (s: typeof site) => loadView(s).then(() => "no message", (e: Error) => e.message);
  check("a pass it does not know", /did not recognise/.test(await says({ ...site, pass: "wrong" })));
  answer = "broken";
  check("an answer it doesn't understand", /doesn't understand/.test(await says(site)));
  check("no website there", /Can't reach/.test(await says({ url: "http://127.0.0.1:9", pass: PASS })));
  process.env.WEBSITE_ORDERS_URL = "";
  check("the address is the shop's website with nothing set up", websiteUrl() === "https://abdullahsons.com", websiteUrl());
} finally {
  await prisma.invoiceItem.deleteMany({ where: { invoiceId: { in: ids.bills } } });
  await prisma.invoice.deleteMany({ where: { id: { in: ids.bills } } });
  await prisma.stockMovement.deleteMany({ where: { productId: { in: ids.products } } });
  await prisma.product.deleteMany({ where: { id: { in: ids.products } } });
  if (ids.customer) await prisma.customer.delete({ where: { id: ids.customer } });
  if (ids.brand) await prisma.brand.delete({ where: { id: ids.brand } });
  server.close();
  await prisma.$disconnect();
}
console.log(failed ? `\n${failed} failed` : "\nAll passed");
process.exit(failed ? 1 : 0);
