"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpDown, Check, PackageSearch, Search, SlidersHorizontal, X } from "lucide-react";
import { discountPercent, isSoldOut, normalizeText } from "@/lib/shared";
import type { Product } from "@/lib/types";
import { useCatalog, useCatalogView } from "@/lib/client/store";
import { markReplace } from "@/components/telegram/AppRoot";
import { ProductGrid, ProductGridSkeleton } from "@/components/shop/ProductCard";
import { Button } from "@/components/ui/Button";
import { MoneyInput } from "@/components/ui/Field";
import { Img } from "@/components/ui/Img";
import { Sheet } from "@/components/ui/Sheet";
import { Chip, EmptyState, SectionTitle, Switch } from "@/components/ui/misc";
import { LANGS, getDict } from "@/lib/i18n";
import { useT } from "@/lib/client/lang";

const SORTS = [{ id: "popular" }, { id: "new" }, { id: "cheap" }, { id: "expensive" }, { id: "discount" }, { id: "rating" }] as const;

type SortId = (typeof SORTS)[number]["id"];

/** Rang nomi barcha tillarda (qidiruv uchun) */
function colorAliases(name: string | null): string[] {
  if (!name) return [];
  return LANGS.map((l) => getDict(l.code).colors[name]).filter(Boolean);
}

function sortProducts(list: Product[], sort: SortId): Product[] {
  const arr = [...list];
  switch (sort) {
    case "new":
      return arr.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    case "cheap":
      return arr.sort((a, b) => a.price - b.price);
    case "expensive":
      return arr.sort((a, b) => b.price - a.price);
    case "discount":
      return arr.sort((a, b) => discountPercent(b.price, b.oldPrice) - discountPercent(a.price, a.oldPrice));
    case "rating":
      return arr.sort((a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount);
    default:
      return arr.sort((a, b) => b.soldCount - a.soldCount || b.ratingCount - a.ratingCount || b.sort - a.sort);
  }
}

export default function CatalogPage() {
  const router = useRouter();
  const params = useSearchParams();
  const { catalog, products, categories, categoryById } = useCatalogView();
  const status = useCatalog((s) => s.status);
  const { t, lang, desc, cat: catName } = useT();

  const q = params.get("q") ?? "";
  const cat = params.get("cat") ? Number(params.get("cat")) : null;
  const sort = (SORTS.some((s) => s.id === params.get("sort")) ? params.get("sort") : "popular") as SortId;
  const sale = params.get("sale") === "1";
  const sizes = (params.get("sizes") ?? "").split(",").filter(Boolean);
  const min = params.get("min") ? Number(params.get("min")) : null;
  const max = params.get("max") ? Number(params.get("max")) : null;
  const showSoldOut = params.get("all") === "1";

  const [query, setQuery] = useState(q);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (params.get("focus") === "1") setTimeout(() => inputRef.current?.focus(), 250);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    next.delete("focus");
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === "") next.delete(k);
      else next.set(k, v);
    }
    markReplace();
    router.replace(`/catalog${next.toString() ? `?${next}` : ""}`, { scroll: false });
  };

  // Qidiruv matnini biroz kechiktirib URL'ga yozamiz
  useEffect(() => {
    if (query === q) return;
    const id = setTimeout(() => update({ q: query.trim() || null }), 250);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  // Qidiruv indeksi: nom, rang va kategoriya — barcha tillarda (rus tilida yozsa ham topiladi)
  const index = useMemo(
    () =>
      new Map(
        products.map((p) => {
          const c = p.categoryId ? categoryById.get(p.categoryId) : undefined;
          const parts = [
            p.title,
            ...Object.values(p.i18n ?? {}).map((x) => x?.title),
            p.colorName,
            ...colorAliases(p.colorName),
            desc(p).slice(0, 300),
            c?.name,
            ...Object.values(c?.i18n ?? {}).map((x) => x?.name),
          ];
          return [p.id, normalizeText(parts.filter(Boolean).join(" "))];
        }),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [products, categoryById, lang],
  );

  const allSizes = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) for (const v of p.variants) if (v.size && v.stock > 0) set.add(v.size);
    const order = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"];
    return [...set].sort((a, b) => {
      const ia = order.indexOf(a.toUpperCase());
      const ib = order.indexOf(b.toUpperCase());
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0) return -1;
      if (ib >= 0) return 1;
      return Number(a) - Number(b) || a.localeCompare(b);
    });
  }, [products]);

  const results = useMemo(() => {
    const tokens = normalizeText(q).split(" ").filter(Boolean);
    const list = products.filter((p) => {
      if (cat && p.categoryId !== cat) return false;
      if (!showSoldOut && isSoldOut(p)) return false;
      if (sale && discountPercent(p.price, p.oldPrice) <= 0) return false;
      if (min != null && p.price < min) return false;
      if (max != null && p.price > max) return false;
      if (sizes.length && !p.variants.some((v) => v.stock > 0 && sizes.includes(v.size))) return false;
      if (tokens.length) {
        const text = index.get(p.id) ?? "";
        if (!tokens.every((tok) => text.includes(tok))) return false;
      }
      return true;
    });
    return sortProducts(list, sort);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, q, cat, sort, sale, min, max, showSoldOut, params.get("sizes"), index]);

  const filterCount = (sale ? 1 : 0) + (sizes.length ? 1 : 0) + (min != null || max != null ? 1 : 0) + (showSoldOut ? 1 : 0);
  const browsing = !q && !cat && !filterCount && !params.get("sort");
  const loading = !catalog && status !== "error";
  const coverFor = (id: number) =>
    categoryById.get(id)?.image ?? products.find((p) => p.categoryId === id)?.images[0] ?? null;

  return (
    <main className="page">
      <div className="sticky top-0 z-30 bg-bg/95 pt-3 pb-2 backdrop-blur-xl">
        <div className="flex items-center gap-2 px-4">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-faint" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.catalog.placeholder}
              enterKeyHint="search"
              onKeyDown={(e) => {
                if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              }}
              className="h-11 w-full rounded-2xl bg-bg2 pr-10 pl-10 text-[16px] outline-none placeholder:text-faint"
            />
            {query && (
              <button
                type="button"
                aria-label={t.common.clear}
                onClick={() => {
                  setQuery("");
                  update({ q: null });
                }}
                className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full bg-faint/30 text-muted"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
          <button
            type="button"
            aria-label={t.catalog.filters}
            onClick={() => setFiltersOpen(true)}
            className="pressable relative flex size-11 shrink-0 items-center justify-center rounded-2xl bg-bg2"
          >
            <SlidersHorizontal className="size-[19px]" />
            {filterCount > 0 && (
              <span className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-accent-fg">
                {filterCount}
              </span>
            )}
          </button>
        </div>
        {categories.length > 0 && (
          <div className="scrollbar-none mt-3 flex gap-2 overflow-x-auto px-4">
            <Chip active={!cat} onClick={() => update({ cat: null })}>
              {t.common.all}
            </Chip>
            {categories.map((c) => (
              <Chip key={c.id} active={cat === c.id} onClick={() => update({ cat: cat === c.id ? null : String(c.id) })}>
                {catName(c)}
              </Chip>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="pt-3">
          <ProductGridSkeleton count={6} />
        </div>
      ) : browsing ? (
        <div className="space-y-7 pt-3">
          {categories.length > 0 && (
            <div className="grid grid-cols-2 gap-3 px-4">
              {categories.map((c) => {
                const count = products.filter((p) => p.categoryId === c.id && !isSoldOut(p)).length;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => update({ cat: String(c.id) })}
                    className="pressable relative overflow-hidden rounded-[22px] text-left"
                  >
                    <Img image={coverFor(c.id)} thumb aspect="4/5" rounded="rounded-[22px]" />
                    <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/60 via-black/5 to-transparent p-3">
                      <div className="text-[16px] leading-tight font-bold text-white">{catName(c)}</div>
                      <div className="mt-0.5 text-[12.5px] text-white/80">{t.catalog.count(count)}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
          <section>
            <SectionTitle title={t.home.allProducts} />
            <ProductGrid products={results} />
          </section>
        </div>
      ) : (
        <div className="pt-2">
          <div className="mb-3 flex items-center justify-between px-4">
            <span className="text-[14px] text-muted">{t.catalog.count(results.length)}</span>
            <button
              type="button"
              onClick={() => setSortOpen(true)}
              className="pressable flex items-center gap-1.5 text-[14px] font-semibold"
            >
              <ArrowUpDown className="size-4" />
              {t.catalog.sorts[sort]}
            </button>
          </div>
          {results.length ? (
            <ProductGrid products={results} />
          ) : (
            <EmptyState
              icon={<PackageSearch className="size-9" strokeWidth={1.5} />}
              title={t.catalog.notFoundTitle}
              text={t.catalog.notFoundText}
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setQuery("");
                    markReplace();
                    router.replace("/catalog", { scroll: false });
                  }}
                >
                  {t.catalog.resetFilters}
                </Button>
              }
            />
          )}
        </div>
      )}

      <Sheet open={sortOpen} onClose={() => setSortOpen(false)} title={t.catalog.sort}>
        <div className="-mx-1 pb-2">
          {SORTS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                update({ sort: s.id === "popular" ? null : s.id });
                setSortOpen(false);
              }}
              className="flex h-12 w-full items-center justify-between rounded-xl px-3 text-[16px] active:bg-bg2"
            >
              {t.catalog.sorts[s.id]}
              {sort === s.id && <Check className="size-5" />}
            </button>
          ))}
        </div>
      </Sheet>

      <FiltersSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        allSizes={allSizes}
        initial={{ sale, sizes, min, max, showSoldOut, sort }}
        onApply={(f) => {
          update({
            sale: f.sale ? "1" : null,
            sizes: f.sizes.length ? f.sizes.join(",") : null,
            min: f.min != null ? String(f.min) : null,
            max: f.max != null ? String(f.max) : null,
            all: f.showSoldOut ? "1" : null,
            sort: f.sort === "popular" ? null : f.sort,
          });
          setFiltersOpen(false);
        }}
      />
    </main>
  );
}

type Filters = { sale: boolean; sizes: string[]; min: number | null; max: number | null; showSoldOut: boolean; sort: SortId };

function FiltersSheet({
  open,
  onClose,
  allSizes,
  initial,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  allSizes: string[];
  initial: Filters;
  onApply: (f: Filters) => void;
}) {
  const [f, setF] = useState<Filters>(initial);
  const { t } = useT();
  useEffect(() => {
    if (open) setF(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t.catalog.filters}
      footer={
        <div className="flex gap-2">
          <Button
            variant="secondary"
            className="flex-1"
            onClick={() => setF({ sale: false, sizes: [], min: null, max: null, showSoldOut: false, sort: "popular" })}
          >
            {t.common.clear}
          </Button>
          <Button className="flex-[2]" onClick={() => onApply(f)}>
            {t.catalog.apply}
          </Button>
        </div>
      }
    >
      <div className="space-y-6 pb-2">
        <div>
          <h4 className="mb-2.5 text-[15px] font-semibold">{t.catalog.sort}</h4>
          <div className="flex flex-wrap gap-2">
            {SORTS.map((s) => (
              <Chip key={s.id} active={f.sort === s.id} onClick={() => setF({ ...f, sort: s.id })}>
                {t.catalog.sorts[s.id]}
              </Chip>
            ))}
          </div>
        </div>
        {allSizes.length > 0 && (
          <div>
            <h4 className="mb-2.5 text-[15px] font-semibold">{t.catalog.size}</h4>
            <div className="flex flex-wrap gap-2">
              {allSizes.map((s) => {
                const on = f.sizes.includes(s);
                return (
                  <Chip
                    key={s}
                    active={on}
                    className="min-w-12 justify-center"
                    onClick={() => setF({ ...f, sizes: on ? f.sizes.filter((x) => x !== s) : [...f.sizes, s] })}
                  >
                    {s}
                  </Chip>
                );
              })}
            </div>
          </div>
        )}
        <div>
          <h4 className="mb-2.5 text-[15px] font-semibold">{t.catalog.price}</h4>
          <div className="grid grid-cols-2 gap-2">
            <MoneyInput value={f.min} onChange={(v) => setF({ ...f, min: v })} placeholder={t.catalog.priceFrom} />
            <MoneyInput value={f.max} onChange={(v) => setF({ ...f, max: v })} placeholder={t.catalog.priceTo} />
          </div>
        </div>
        <div className="space-y-1 rounded-2xl bg-bg2 px-4">
          <label className="flex h-14 items-center justify-between border-b border-line">
            <span className="text-[15px] font-medium">{t.catalog.onlySale}</span>
            <Switch checked={f.sale} onChange={(v) => setF({ ...f, sale: v })} />
          </label>
          <label className="flex h-14 items-center justify-between">
            <span className="text-[15px] font-medium">{t.catalog.showSoldOut}</span>
            <Switch checked={f.showSoldOut} onChange={(v) => setF({ ...f, showSoldOut: v })} />
          </label>
        </div>
      </div>
    </Sheet>
  );
}
