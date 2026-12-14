"use client";

import useSWR from "swr";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Inbox, Search } from "lucide-react";
import type { Order } from "@/lib/types";
import { fetcher } from "@/lib/client/api";
import { markReplace } from "@/components/telegram/AppRoot";
import { AdminHeader } from "@/components/admin/bits";
import { OrderCard } from "@/components/shop/OrderBits";
import { Chip, EmptyState, Skeleton } from "@/components/ui/misc";

const GROUPS = [
  { id: "new", label: "Yangi" },
  { id: "active", label: "Jarayonda" },
  { id: "done", label: "Yakunlangan" },
  { id: "cancelled", label: "Bekor" },
  { id: "all", label: "Hammasi" },
];

export default function AdminOrdersPage() {
  const router = useRouter();
  const params = useSearchParams();
  const group = params.get("group") ?? "new";
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const key = `/api/admin/orders?group=${debounced ? "all" : group}${debounced ? `&q=${encodeURIComponent(debounced)}` : ""}`;
  const { data, isLoading } = useSWR<{ orders: Order[]; counts: Record<string, number> }>(key, fetcher, {
    refreshInterval: 20000,
    keepPreviousData: true,
  });

  return (
    <main className="page">
      <AdminHeader title="Buyurtmalar" />
      <div className="px-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-faint" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Raqam, ism yoki telefon"
            className="h-11 w-full rounded-2xl bg-bg2 pr-4 pl-10 text-[16px] outline-none placeholder:text-faint"
          />
        </div>
      </div>
      {!debounced && (
        <div className="scrollbar-none mt-3 flex gap-2 overflow-x-auto px-4">
          {GROUPS.map((g) => (
            <Chip
              key={g.id}
              active={group === g.id}
              onClick={() => {
                markReplace();
                router.replace(`/admin/orders?group=${g.id}`, { scroll: false });
              }}
            >
              {g.label}
              {!!data?.counts[g.id] && g.id !== "all" && g.id !== "done" && g.id !== "cancelled" && (
                <span
                  className={`rounded-full px-1.5 text-[11px] leading-5 font-bold ${group === g.id ? "bg-accent-fg/20" : "bg-sale text-white"}`}
                >
                  {data.counts[g.id]}
                </span>
              )}
            </Chip>
          ))}
        </div>
      )}
      <div className="mt-4 space-y-2 px-4">
        {isLoading && !data ? (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[124px]" />)
        ) : data?.orders.length ? (
          data.orders.map((o) => <OrderCard key={o.id} order={o} href={`/admin/orders/${o.id}`} />)
        ) : (
          <EmptyState
            icon={<Inbox className="size-9" strokeWidth={1.5} />}
            title={debounced ? "Hech narsa topilmadi" : "Buyurtmalar yoʻq"}
            text={debounced ? "Boshqa soʻz bilan qidirib koʻring." : "Yangi buyurtmalar kelganda shu yerda va Telegram'da koʻrinadi."}
          />
        )}
      </div>
    </main>
  );
}
