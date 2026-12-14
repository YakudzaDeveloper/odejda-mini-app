"use client";

import useSWR from "swr";
import { useEffect, useState } from "react";
import { Search, Users } from "lucide-react";
import { formatPhone } from "@/lib/shared";
import { useT } from "@/lib/client/lang";
import { fetcher } from "@/lib/client/api";
import { openTelegramChat } from "@/lib/client/tg";
import { AdminHeader } from "@/components/admin/bits";
import { Avatar, Badge, EmptyState, Skeleton } from "@/components/ui/misc";

type Customer = {
  id: number;
  name: string;
  username: string | null;
  phone: string | null;
  photoUrl: string | null;
  isBlocked: boolean;
  orders: number;
  spent: number;
};

export default function CustomersPage() {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const { t, money: formatMoney } = useT();
  const ct = t.admin.customers;
  useEffect(() => {
    const id = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(id);
  }, [q]);
  const { data } = useSWR<{ customers: Customer[] }>(`/api/admin/customers${debounced ? `?q=${encodeURIComponent(debounced)}` : ""}`, fetcher, {
    keepPreviousData: true,
  });
  return (
    <main className="page">
      <AdminHeader title={ct.title} subtitle={ct.subtitle} />
      <div className="px-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-faint" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={ct.search}
            className="h-11 w-full rounded-2xl bg-bg2 pr-4 pl-10 text-[16px] outline-none placeholder:text-faint"
          />
        </div>
      </div>
      <div className="mt-3">
        {!data ? (
          <div className="space-y-2 px-4">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        ) : data.customers.length ? (
          <ul>
            {data.customers.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  disabled={!c.username}
                  onClick={() => c.username && openTelegramChat(c.username)}
                  className="flex w-full items-center gap-3 border-b border-line px-4 py-3 text-left"
                >
                  <Avatar src={c.photoUrl} name={c.name} size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 truncate text-[15px] font-medium">
                      {c.name}
                      {c.isBlocked && <Badge tone="danger">{ct.blocked}</Badge>}
                    </div>
                    <div className="truncate text-[12.5px] text-muted">
                      {[c.username && `@${c.username}`, c.phone && formatPhone(c.phone)].filter(Boolean).join(" · ") || `ID ${c.id}`}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-[14px] font-semibold tabular">{c.spent ? formatMoney(c.spent) : "—"}</div>
                    <div className="text-[12px] text-muted">{ct.orders(c.orders)}</div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={<Users className="size-9" strokeWidth={1.5} />} title={ct.emptyTitle} text={ct.emptyText} />
        )}
      </div>
    </main>
  );
}
