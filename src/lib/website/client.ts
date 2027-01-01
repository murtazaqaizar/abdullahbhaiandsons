// Reading from the website. GET only: there is no code here that could change it, and
// nothing about costs, ledgers or balances is ever sent (only the pass and a position).
import { z } from "zod";

const int = z.number().int();
const when = z.iso.datetime();

const orderSchema = z.object({
  ref: z.string().min(1).max(40),
  status: z.string().max(30),
  fulfilment: z.string().max(30),
  payment: z.string().max(30),
  customerName: z.string(),
  customerPhone: z.string(),
  city: z.string(),
  address: z.string(),
  note: z.string(),
  subtotalPaisa: int,
  shippingPaisa: int,
  totalPaisa: int,
  placedAt: when,
  updatedAt: when,
  items: z.array(z.object({ code: z.string(), brand: z.string(), model: z.string(), name: z.string(), qty: int, unitPricePaisa: int })),
  slips: z.array(z.object({ number: int, madeAt: when, cancelled: z.boolean(), items: z.array(z.object({ code: z.string(), qty: int })) })),
});
const ordersPage = z.object({ orders: z.array(orderSchema), more: z.boolean(), next: z.object({ after: when, id: z.string() }).nullable() });
export type WebsiteOrderData = z.infer<typeof orderSchema>;

/** A sentence the shop can act on. */
export class WebsiteError extends Error {}

/** Where the orders are, and the software's pass: Vercel's signed proof of which program is asking. */
export type Site = { url: string; pass: string };

async function get<T>(site: Site, path: string, query: Record<string, string>, schema: z.ZodType<T>): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${site.url}/api/software/${path}?${new URLSearchParams(query)}`, {
      headers: { authorization: `Bearer ${site.pass}` },
      cache: "no-store",
      redirect: "manual", // never carry the pass to another address
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new WebsiteError("Can't reach the website. It may be down, or this computer may be offline.");
  }
  if (res.status === 401) throw new WebsiteError("The website did not recognise this software.");
  if (res.status === 429) throw new WebsiteError("The website is blocking us after too many refused tries. Wait 15 minutes.");
  if (res.status >= 300 && res.status < 400) throw new WebsiteError("The website's address has changed, so its orders can't be read.");
  if (res.status === 404) throw new WebsiteError("The website has no orders link for the software.");
  if (!res.ok) throw new WebsiteError(`The website answered with an error (${res.status}).`);
  const parsed = schema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) {
    console.error("[website] unexpected answer", path, parsed.error.issues.slice(0, 3));
    throw new WebsiteError("The website sent something the software doesn't understand. The two may need updating together.");
  }
  return parsed.data;
}

export const fetchOrders = (site: Site, query: { from?: Date | null; after?: Date | null; id?: string }) =>
  get(
    site,
    "orders",
    {
      ...(query.from ? { from: query.from.toISOString() } : {}),
      ...(query.after ? { after: query.after.toISOString(), id: query.id ?? "" } : {}),
    },
    ordersPage
  );
