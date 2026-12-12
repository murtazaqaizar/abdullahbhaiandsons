import Link from "next/link";
import { Fragment } from "react";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/guards";
import { can } from "@/lib/permissions";
import { getColorStockMap, getLocationStockMap, getStockMap } from "@/lib/stock";
import { locStockKey } from "@/lib/locations";
import { colorsOf, stockKey } from "@/lib/variants";
import { formatPKR } from "@/lib/money";
import { PRODUCT_BRAND, UNIT_FIELDS, listLocations } from "@/lib/products";
import { productDetails } from "@/lib/product-label";
import { formatQty, formatQtyUnit, unitOf, unitShort, type Unit } from "@/lib/qty";
import {
  Badge,
  Button,
  EmptyState,
  Panel,
  PageHeader,
  RowMenu,
  rowClass,
  tableClass,
  tdClass,
  tdNumClass,
  thClass,
  thNumClass,
} from "@/components/ui";
import { Pagination } from "@/components/list-controls";
import { Swatch } from "@/components/color-select";
import { DeleteButton } from "@/components/delete-button";
import { ProductsFilters } from "./products-filters";
import { StockAdjuster } from "./stock-adjuster";
import { deleteProduct } from "./actions";
import type { Prisma } from "@/generated/prisma/client";

const PAGE_SIZE = 30;
const NO_CATEGORY = "none";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    page?: string;
    low?: string;
    category?: string;
    color?: string;
    brand?: string;
    location?: string;
  }>;
}) {
  const user = await requirePage("products");
  // Cost columns: the owner, or staff with "See cost prices & profit".
  const seeCost = can(user.access, "costs");
  const seeLedger = can(user.access, "stockLedger");
  // The switches inside Products / Stock.
  const canEdit = can(user.access, "productEdit");
  const canStock = can(user.access, "productStock");
  const canDelete = can(user.access, "productDelete");
  const canImport = can(user.access, "productImport");
  const hasMenu = seeLedger || canEdit || canDelete;
  const sp = await searchParams;
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);

  const where: Prisma.ProductWhereInput = { active: true };
  if (sp.q) {
    where.OR = [
      { name: { contains: sp.q, mode: "insensitive" } },
      { code: { contains: sp.q, mode: "insensitive" } },
      { size: { contains: sp.q, mode: "insensitive" } },
      { variant: { contains: sp.q, mode: "insensitive" } },
      { model: { contains: sp.q, mode: "insensitive" } },
      { specification: { contains: sp.q, mode: "insensitive" } },
      { brand: { name: { contains: sp.q, mode: "insensitive" } } },
      { colors: { some: { color: { name: { contains: sp.q, mode: "insensitive" } } } } },
      { category: { name: { contains: sp.q, mode: "insensitive" } } },
    ];
  }
  // ?category=<id> filters to one category; ?category=none = products without one.
  if (sp.category === NO_CATEGORY) where.categoryId = null;
  else if (sp.category) where.categoryId = sp.category;
  // ?color=<id> shows only products that come in that color, and only that color's row.
  if (sp.color) where.colors = { some: { colorId: sp.color } };
  // ?brand=<id> shows only that brand's products.
  if (sp.brand) where.brandId = sp.brand;
  // ?location=<id> (client C): products that have had stock there, showing that
  // location's quantity instead of the total.
  if (sp.location) where.movements = { some: { locationId: sp.location } };

  const [categories, usedColors, usedBrands, products, total, locations] = await Promise.all([
    prisma.category.findMany({
      where:
        sp.category && sp.category !== NO_CATEGORY
          ? { OR: [{ products: { some: { active: true } } }, { id: sp.category }] }
          : { products: { some: { active: true } } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, unit: { select: UNIT_FIELDS } },
    }),
    // Color chips: only colors some product actually comes in.
    prisma.color.findMany({ where: { variants: { some: {} } }, orderBy: { name: "asc" }, select: { id: true, name: true, hex: true } }),
    // Brand chips: only brands some active product actually carries.
    prisma.brand.findMany({ where: { products: { some: { active: true } } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.product.findMany({
      where,
      include: { category: { select: { name: true, unit: true } }, ...PRODUCT_BRAND, colors: { select: { color: { select: { id: true, name: true, hex: true } } } } },
      orderBy: { code: "asc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.product.count({ where }),
    listLocations(),
  ]);
  const ids = products.map((p) => p.id);
  // Several locations (client C): stock per location too, for the breakdown line
  // and the location filter. One location = the page works exactly as before.
  const multi = locations.length > 1;
  const [stock, colorStock, locStock] = await Promise.all([
    getStockMap(ids),
    getColorStockMap(ids),
    multi ? getLocationStockMap(ids) : Promise.resolve(new Map<string, number>()),
  ]);
  const picked = multi && sp.location ? locations.find((l) => l.id === sp.location) : undefined;

  // Stock of a product (all colors) or one color, in one location.
  const atLocation = (productId: string, colorId: string | null, locationId: string) => {
    if (colorId !== null) return locStock.get(locStockKey(productId, colorId, locationId)) ?? 0;
    let sum = 0;
    for (const [k, q] of locStock) {
      const [pid, , lid] = k.split("|");
      if (pid === productId && lid === locationId) sum += q;
    }
    return sum;
  };
  // "Shop 40 · Warehouse 260" — only places that hold some.
  const breakdown = (productId: string, colorId: string | null, unit: Unit) =>
    locations
      .map((l) => ({ name: l.name, q: atLocation(productId, colorId, l.id) }))
      .filter((x) => x.q !== 0)
      .map((x) => `${x.name} ${formatQtyUnit(x.q, unit)}`)
      .join(" · ");

  return (
    <div>
      <PageHeader
        title="Products / Stock"
        description="Catalogue with sizes & variants, live stock levels and low-stock alerts."
        action={
          <div className="flex flex-wrap gap-2.5">
            {canImport && (
              <Link href="/products/import">
                <Button variant="secondary">Import from Excel</Button>
              </Link>
            )}
            {canEdit && (
              <Link href="/products/new">
                <Button>+ New product</Button>
              </Link>
            )}
          </div>
        }
      />

      <Panel>
        <ProductsFilters
          q={sp.q}
          category={sp.category}
          brand={sp.brand}
          color={sp.color}
          location={sp.location}
          categories={categories.map((c) => ({
            id: c.id,
            name: c.name,
            unitShort: unitShort(c.unit as Unit),
          }))}
          brands={usedBrands}
          colors={usedColors}
          locations={locations}
        />

        {products.length === 0 ? (
          <EmptyState>
            {picked && !sp.q && !sp.category && !sp.brand && !sp.color
              ? `Nothing has been stocked in ${picked.name} yet.`
              : sp.q || sp.category || sp.brand || sp.color || sp.location
                ? "No products match those filters."
                : "No products yet. Add your first product to begin."}
          </EmptyState>
        ) : (
          <div className="tablewrap">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Code</th>
                  <th className={thClass}>Product</th>
                  <th className={thNumClass}>{picked ? `In ${picked.name}` : "Stock"}</th>
                  {seeCost && <th className={thNumClass}>Latest cost</th>}
                  {canStock && <th className={thClass}>Adjust</th>}
                  <th className={thClass} />
                </tr>
              </thead>
              <tbody>
                {products.map((p) => {
                  const qty = stock.get(p.id) ?? 0;
                  const low = qty <= p.minStockMilli;
                  const unit = unitOf(p);
                  // Color variants: one row per color under the product (filtered to
                  // the chosen color chip, if any). The product row then shows the total.
                  const colors = colorsOf(p).filter((c) => !sp.color || c.id === sp.color);
                  const hasColors = colors.length > 0;
                  return (
                    <Fragment key={p.id}>
                    <tr className={rowClass}>
                      <td
                        className={`${tdClass} font-mono text-[13px] text-ink-muted`}
                        data-label="Code"
                      >
                        {p.code}
                      </td>
                      <td className={tdClass} data-label="Product">
                        <div className="text-right sm:text-left">
                          {seeLedger ? (
                            <Link
                              href={`/products/${p.id}/ledger${picked ? `?location=${picked.id}` : ""}`}
                              className="block font-medium text-ink hover:underline"
                              title="Stock ledger"
                            >
                              {p.name}
                            </Link>
                          ) : (
                            <span className="block font-medium text-ink">{p.name}</span>
                          )}
                          <div className="text-[13px] text-ink-muted">{productDetails(p)}</div>
                          {p.specification && (
                            <div className="text-[13px] text-ink-faint">{p.specification}</div>
                          )}
                        </div>
                      </td>
                      <td className={tdNumClass} data-label={picked ? `In ${picked.name}` : "Stock"}>
                        <span className="font-medium text-ink">
                          {hasColors && <span className="mr-1 font-sans text-[13px] font-normal text-ink-muted">Total</span>}
                          {formatQtyUnit(picked ? atLocation(p.id, null, picked.id) : qty, unit)}
                        </span>
                        {/* Low-stock is judged on the total across locations (client C's choice). */}
                        {low && (
                          <span className="ml-2">
                            <Badge tone="red">Low · min {formatQty(p.minStockMilli)}</Badge>
                          </span>
                        )}
                        {multi && (
                          <div className="font-sans text-[13px] font-normal text-ink-muted">
                            {picked ? `of ${formatQtyUnit(qty, unit)} total` : breakdown(p.id, null, unit)}
                          </div>
                        )}
                      </td>
                      {seeCost && (
                        <td className={tdNumClass} data-label="Latest cost">
                          {formatPKR(p.latestCostPaisa)}
                        </td>
                      )}
                      {canStock && (
                        <td className={tdClass} data-label="Adjust">
                          {hasColors ? (
                            <span className="text-[13px] text-ink-muted">Per color below</span>
                          ) : (
                            <StockAdjuster productId={p.id} unit={unit} locations={locations} defaultLocationId={picked?.id} />
                          )}
                        </td>
                      )}
                      <td className={`${tdClass} text-right`} data-label={hasMenu ? "Actions" : undefined}>
                        {hasMenu && (
                          <RowMenu>
                            {seeLedger && (
                              <Link href={`/products/${p.id}/ledger${picked ? `?location=${picked.id}` : ""}`}>Stock ledger</Link>
                            )}
                            {canEdit && <Link href={`/products/${p.id}/edit`}>Edit product</Link>}
                            {canDelete && (
                              <DeleteButton action={deleteProduct} hidden={{ productId: p.id }} />
                            )}
                          </RowMenu>
                        )}
                      </td>
                    </tr>
                    {colors.map((c) => (
                      <tr key={c.id} className="bg-surface-alt/40">
                        <td className={tdClass} />
                        <td className={tdClass} data-label="Color">
                          <span className="flex items-center gap-2 pl-4 text-[15px] text-ink sm:justify-start">
                            <Swatch hex={c.hex} size={14} />
                            {c.name}
                          </span>
                        </td>
                        <td className={tdNumClass} data-label={`${c.name} stock`}>
                          {formatQtyUnit(
                            picked ? atLocation(p.id, c.id, picked.id) : (colorStock.get(stockKey(p.id, c.id)) ?? 0),
                            unit
                          )}
                          {multi && !picked && (
                            <div className="font-sans text-[13px] text-ink-muted">{breakdown(p.id, c.id, unit)}</div>
                          )}
                        </td>
                        {seeCost && <td className={tdClass} />}
                        {canStock && (
                          <td className={tdClass} data-label="Adjust">
                            <StockAdjuster productId={p.id} colorId={c.id} unit={unit} locations={locations} defaultLocationId={picked?.id} />
                          </td>
                        )}
                        <td className={tdClass} />
                      </tr>
                    ))}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Pagination
        basePath="/products"
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        params={{ q: sp.q, category: sp.category, color: sp.color, brand: sp.brand, location: sp.location }}
      />
    </div>
  );
}
