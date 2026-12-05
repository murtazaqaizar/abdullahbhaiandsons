"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Swatch } from "@/components/color-select";
import { Select, inputClass } from "@/components/ui";

export type CategoryFilterOption = { id: string; name: string; unitShort: string };
export type BrandFilterOption = { id: string; name: string };
export type ColorFilterOption = { id: string; name: string; hex: string };
export type LocationFilterOption = { id: string; name: string };

type ComboboxOption = {
  id: string;
  label: string;
  hint?: string;
  hex?: string;
};

const MAX_VISIBLE = 60;

function FilterCombobox({
  id,
  label,
  placeholder,
  allLabel,
  options,
  value,
  onChange,
  widthClass = "w-full sm:w-[220px]",
}: {
  id: string;
  label: string;
  placeholder: string;
  allLabel: string;
  options: ComboboxOption[];
  value: string;
  onChange: (id: string) => void;
  widthClass?: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(
    () => options.find((o) => o.id === value) ?? null,
    [options, value]
  );

  const { visible, totalMatches } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = !q
      ? options
      : options.filter((o) => {
          const hay = `${o.label} ${o.hint ?? ""}`.toLowerCase();
          return q.split(/\s+/).every((w) => hay.includes(w));
        });

    const allOpt: ComboboxOption[] = !q ? [{ id: "", label: allLabel }] : [];
    const list = [...allOpt, ...matched];
    return {
      visible: list.slice(0, MAX_VISIBLE),
      totalMatches: list.length,
    };
  }, [options, query, allLabel]);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  function pick(nextId: string) {
    setQuery("");
    setOpen(false);
    if (nextId !== value) onChange(nextId);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open && (e.key === "ArrowDown" || e.key === "Enter")) {
      setOpen(true);
      setHighlight(0);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight((h) => Math.min(h + 1, Math.max(0, visible.length - 1)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const hit = visible[highlight];
      if (hit) pick(hit.id);
    } else if (e.key === "Escape") {
      setOpen(false);
      setQuery("");
    }
  }

  const showSwatch = !open && Boolean(selected?.hex);
  const listboxId = `${id}-listbox`;

  return (
    <div className={widthClass} ref={boxRef}>
      <label
        htmlFor={id}
        className="mb-1.5 block text-[13px] font-medium text-ink-muted"
      >
        {label}
      </label>
      <div className="relative">
        {showSwatch && selected?.hex && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
            <Swatch hex={selected.hex} size={12} />
          </span>
        )}
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          placeholder={selected ? selected.label : placeholder}
          value={open ? query : selected ? selected.label : ""}
          onChange={(e) => {
            setQuery(e.target.value);
            setHighlight(0);
            setOpen(true);
          }}
          onFocus={() => {
            setOpen(true);
            setQuery("");
            setHighlight(0);
          }}
          onKeyDown={onKeyDown}
          className={`${inputClass} pr-9 ${showSwatch ? "pl-8" : ""} ${
            value && !open ? "border-accent" : ""
          }`}
        />
        {value ? (
          <button
            type="button"
            aria-label={`Clear ${label}`}
            onMouseDown={(e) => {
              e.preventDefault();
              setQuery("");
              setOpen(false);
              onChange("");
            }}
            className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-chip text-sm text-ink-muted transition-colors hover:bg-surface-alt hover:text-ink"
          >
            ×
          </button>
        ) : (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-ink-faint"
          >
            ▾
          </span>
        )}

        {open && (
          <ul
            id={listboxId}
            role="listbox"
            className="absolute z-30 mt-1 max-h-64 w-full min-w-[220px] overflow-y-auto rounded-control border border-line-strong bg-surface shadow-float"
          >
            {visible.length === 0 ? (
              <li className="px-3.5 py-2.5 text-sm text-ink-muted">
                No match for “{query}”
              </li>
            ) : (
              visible.map((o, i) => {
                const active = i === highlight;
                const isSelected = o.id === value;
                return (
                  <li
                    key={o.id || "__all__"}
                    role="option"
                    aria-selected={active}
                    onMouseEnter={() => setHighlight(i)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      pick(o.id);
                    }}
                    className={`flex cursor-pointer items-center justify-between gap-2.5 px-3.5 py-2 text-sm ${
                      active
                        ? "bg-accent-soft text-accent"
                        : isSelected
                          ? "bg-surface-alt font-medium text-ink"
                          : "text-ink"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2 truncate">
                      {o.hex && <Swatch hex={o.hex} size={12} />}
                      <span className="truncate">{o.label}</span>
                    </span>
                    {o.hint && (
                      <span
                        className={`shrink-0 text-[13px] ${
                          active ? "text-accent" : "text-ink-faint"
                        }`}
                      >
                        {o.hint}
                      </span>
                    )}
                  </li>
                );
              })
            )}
            {totalMatches > MAX_VISIBLE && (
              <li className="border-t border-line bg-surface-alt px-3.5 py-2 text-[12px] text-ink-muted">
                Showing {MAX_VISIBLE} of {totalMatches} — type to narrow
              </li>
            )}
          </ul>
        )}
      </div>
    </div>
  );
}

export function ProductsFilters({
  q,
  category,
  brand,
  color,
  location,
  categories,
  brands,
  colors,
  locations,
}: {
  q?: string;
  category?: string;
  brand?: string;
  color?: string;
  location?: string;
  categories: CategoryFilterOption[];
  brands: BrandFilterOption[];
  colors: ColorFilterOption[];
  locations: LocationFilterOption[];
}) {
  const router = useRouter();
  const qRef = useRef<HTMLInputElement>(null);

  const categoryOptions = useMemo<ComboboxOption[]>(
    () =>
      categories.map((c) => ({
        id: c.id,
        label: c.name,
        hint: c.unitShort,
      })),
    [categories]
  );

  const brandOptions = useMemo<ComboboxOption[]>(
    () => brands.map((b) => ({ id: b.id, label: b.name })),
    [brands]
  );

  const colorOptions = useMemo<ComboboxOption[]>(
    () => colors.map((c) => ({ id: c.id, label: c.name, hex: c.hex })),
    [colors]
  );

  function apply(patch: {
    q?: string;
    category?: string;
    brand?: string;
    color?: string;
    location?: string;
  }) {
    const next = {
      q: qRef.current?.value.trim() ?? q ?? "",
      category: category ?? "",
      brand: brand ?? "",
      color: color ?? "",
      location: location ?? "",
      ...patch,
    };
    const qs = new URLSearchParams();
    if (next.q) qs.set("q", next.q);
    if (next.category) qs.set("category", next.category);
    if (next.brand) qs.set("brand", next.brand);
    if (next.color) qs.set("color", next.color);
    if (next.location) qs.set("location", next.location);
    const queryStr = qs.toString();
    router.push(queryStr ? `/products?${queryStr}` : "/products");
  }

  const hasAnyFilter = Boolean(q || category || brand || color || location);
  const showFilterBar =
    categories.length > 0 ||
    brands.length > 0 ||
    colors.length > 0 ||
    locations.length > 1;

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          apply({ q: qRef.current?.value.trim() ?? "" });
        }}
        className="flex flex-wrap items-end gap-2.5 border-b border-line px-4 py-4 md:px-6"
      >
        <div className="min-w-[200px] flex-1">
          <label
            htmlFor="q"
            className="mb-1.5 block text-[13px] font-medium text-ink-muted"
          >
            Search
          </label>
          <input
            ref={qRef}
            key={q ?? ""}
            id="q"
            name="q"
            defaultValue={q ?? ""}
            placeholder="Search name, code, brand, model, size, spec, color or category"
            className={inputClass}
          />
        </div>
        <button
          type="submit"
          className="h-10 rounded-control bg-accent px-5 text-[15px] font-semibold text-white transition-colors duration-150 hover:bg-accent-hover active:bg-accent-press"
        >
          Search
        </button>
        {hasAnyFilter && (
          <Link
            href="/products"
            className="inline-flex h-10 items-center rounded-control border border-line-strong bg-surface px-5 text-[15px] font-semibold text-ink transition-colors duration-150 hover:bg-surface-alt"
          >
            Clear
          </Link>
        )}
      </form>

      {showFilterBar && (
        <div className="flex flex-wrap items-end gap-3 border-b border-line bg-surface-alt/50 px-4 py-3 md:px-6">
          {categories.length > 0 && (
            <FilterCombobox
              id="filter-category"
              label="Product"
              placeholder="All products"
              allLabel="All products"
              options={categoryOptions}
              value={category ?? ""}
              onChange={(id) => apply({ category: id })}
              widthClass="w-full sm:w-[280px]"
            />
          )}
          {brands.length > 0 && (
            <FilterCombobox
              id="filter-brand"
              label="Brand"
              placeholder="All brands"
              allLabel="All brands"
              options={brandOptions}
              value={brand ?? ""}
              onChange={(id) => apply({ brand: id })}
              widthClass="w-full sm:w-[210px]"
            />
          )}
          {colors.length > 0 && (
            <FilterCombobox
              id="filter-color"
              label="Color"
              placeholder="All colors"
              allLabel="All colors"
              options={colorOptions}
              value={color ?? ""}
              onChange={(id) => apply({ color: id })}
              widthClass="w-full sm:w-[180px]"
            />
          )}
          {locations.length > 1 && (
            <div className="w-full sm:w-auto sm:min-w-[160px]">
              <label
                htmlFor="filter-location"
                className="mb-1.5 block text-[13px] font-medium text-ink-muted"
              >
                Location
              </label>
              <Select
                id="filter-location"
                value={location ?? ""}
                onChange={(e) => apply({ location: e.target.value })}
                className={`w-full sm:w-auto sm:min-w-[160px] ${
                  location ? "border-accent" : ""
                }`}
              >
                <option value="">All locations</option>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>
      )}
    </>
  );
}
