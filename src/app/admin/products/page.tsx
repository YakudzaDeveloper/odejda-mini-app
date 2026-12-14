"use client";

import useSWR from "swr";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Plus, Search, Shirt } from "lucide-react";
import type { Product } from "@/lib/types";
import { normalizeText, totalStock } from "@/lib/shared";
import { useT } from "@/lib/client/lang";
import { fetcher } from "@/lib/client/api";
import { useCatalog } from "@/lib/client/store";
import { markReplace } from "@/components/telegram/AppRoot";
import { AdminHeader } from "@/components/admin/bits";
import { Img } from "@/components/ui/Img";
import { Badge, Chip, EmptyState, Skeleton } from "@/components/ui/misc";

type AdminProduct = Product & { isActive: boolean };

const FILTERS = [{ id: "all" }, { id: "active" }, { id: "hidden" }, { id: "low" }, { id: "out" }, { id: "demo" }];

export default function AdminProductsPage() {
  const router = useRouter();
  const params = useSearchParams();
  const filter = params.get("filter") ?? "all";
  const [q, setQ] = useState("");
  const low = useCatalog((s) => s.catalog?.settings.lowStockThreshold ?? 3);
  const { data, isLoading } = useSWR<{ products: AdminProduct[] }>("/api/admin/products", fetcher);
  const { t, money: formatMoney, color } = useT();
  const pt = t.admin.products;

  const list = useMemo(() => {
    const tokens = normalizeText(q).split(" ").filter(Boolean);
    return (data?.products ?? []).filter((p) => {
      const stock = totalStock(p);
      if (filter === "active" && !p.isActive) return false;
      if (filter === "hidden" && p.isActive) return false;
      if (filter === "low" && !(p.variants.some((v) => v.stock > 0 && v.stock <= low))) return false;
      if (filter === "out" && stock > 0) return false;
      if (filter === "demo" && !p.isDemo) return false;
      if (tokens.length) {
        const text = normalizeText(
          [p.title, ...Object.values(p.i18n ?? {}).map((x) => x?.title), p.colorName].filter(Boolean).join(" "),
        );
        if (!tokens.every((tok) => text.includes(tok))) return false;
      }
      return true;
    });
  }, [data, q, filter, low]);

  const hasDemo = data?.products.some((p) => p.isDemo);

  return (
    <main className="page">
      <AdminHeader
        title={pt.title}
        subtitle={data ? pt.count(data.products.filter((p) => !p.isDemo).length) : undefined}
        action={
          <Link
            href="/admin/products/new"
            className="pressable flex h-11 items-center gap-1.5 rounded-2xl bg-accent px-4 text-[15px] font-semibold text-accent-fg"
          >
            <Plus className="size-5" />
            {t.common.add}
          </Link>
        }
      />
      <div className="px-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-faint" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={pt.search}
            className="h-11 w-full rounded-2xl bg-bg2 pr-4 pl-10 text-[16px] outline-none placeholder:text-faint"
          />
        </div>
      </div>
      <div className="scrollbar-none mt-3 flex gap-2 overflow-x-auto px-4">
        {FILTERS.filter((f) => f.id !== "demo" || hasDemo).map((f) => (
          <Chip
            key={f.id}
            active={filter === f.id}
            onClick={() => {
              markReplace();
              router.replace(`/admin/products${f.id === "all" ? "" : `?filter=${f.id}`}`, { scroll: false });
            }}
          >
            {pt.filters[f.id]}
          </Chip>
        ))}
      </div>
      <div className="mt-3">
        {isLoading ? (
          <div className="space-y-2 px-4">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-[92px]" />
            ))}
          </div>
        ) : list.length ? (
          <ul>
            {list.map((p) => {
              const stock = totalStock(p);
              return (
                <li key={p.id}>
                  <Link href={`/admin/products/${p.id}`} className="flex gap-3 border-b border-line px-4 py-3 active:bg-bg2">
                    <div className="w-[60px] shrink-0">
                      <Img image={p.images[0]} thumb aspect="3/4" rounded="rounded-xl" className={!p.isActive ? "opacity-50" : ""} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="line-clamp-2 text-[14.5px] leading-snug font-medium">
                        {p.title}
                        {p.colorName ? <span className="text-muted">, {color(p.colorName).toLowerCase()}</span> : null}
                      </div>
                      <div className="mt-0.5 text-[14px] font-semibold tabular">{formatMoney(p.price)}</div>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {!p.isActive && <Badge>{t.common.hidden}</Badge>}
                        {p.isDemo && <Badge tone="warning">{t.common.demo}</Badge>}
                        {stock === 0 ? (
                          <Badge tone="danger">{t.common.soldOut}</Badge>
                        ) : (
                          <Badge tone={p.variants.some((v) => v.stock > 0 && v.stock <= low) ? "warning" : "neutral"}>
                            {t.common.pcs(stock)}
                            {p.variants.length > 1 || p.variants[0]?.size
                              ? ` · ${p.variants.map((v) => `${v.size}:${v.stock}`).join(" ")}`
                              : ""}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState
            icon={<Shirt className="size-9" strokeWidth={1.5} />}
            title={q || filter !== "all" ? t.catalog.notFoundTitle : pt.emptyTitle}
            text={q || filter !== "all" ? undefined : pt.emptyText}
            action={
              !q && filter === "all" ? (
                <Link href="/admin/products/new" className="pressable inline-flex h-11 items-center rounded-2xl bg-accent px-5 font-semibold text-accent-fg">
                  {pt.addProduct}
                </Link>
              ) : undefined
            }
          />
        )}
      </div>
    </main>
  );
}
