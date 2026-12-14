"use client";

import useSWR from "swr";
import Link from "next/link";
import { useState } from "react";
import { STATUS_LABELS, formatMoney } from "@/lib/shared";
import type { OrderStatus } from "@/lib/types";
import { fetcher } from "@/lib/client/api";
import { AdminHeader, RevenueChart, StatCard, type Stats, shortMoney } from "@/components/admin/bits";
import { Img } from "@/components/ui/Img";
import { PageSpinner, Segmented } from "@/components/ui/misc";

export default function StatsPage() {
  const [days, setDays] = useState<"7" | "30" | "90">("30");
  const { data } = useSWR<Stats>(`/api/admin/stats?days=${days}`, fetcher, { keepPreviousData: true });
  return (
    <main className="page space-y-5">
      <AdminHeader title="Statistika" />
      <div className="px-4">
        <Segmented
          value={days}
          onChange={setDays}
          options={[
            { value: "7", label: "7 kun" },
            { value: "30", label: "30 kun" },
            { value: "90", label: "90 kun" },
          ]}
        />
      </div>
      {!data ? (
        <PageSpinner />
      ) : (
        <>
          <section className="grid grid-cols-2 gap-2 px-4">
            <StatCard tone="accent" label="Tushum" value={`${shortMoney(data.revenue)} soʻm`} hint={`${data.orders} ta buyurtma`} />
            <StatCard label="Oʻrtacha chek" value={`${shortMoney(data.avgOrder)} soʻm`} />
            <StatCard label="Xaridorlar" value={data.buyers} hint="Buyurtma berganlar" />
            <StatCard label="Yangi foydalanuvchilar" value={data.users.newUsers} hint={`Jami: ${data.users.total}`} />
          </section>
          <section className="px-4">
            <RevenueChart daily={data.daily} />
          </section>
          <section className="px-4">
            <h2 className="mb-3 text-[17px] font-bold">Buyurtmalar holati (hammasi)</h2>
            <div className="rounded-2xl bg-bg2 px-4">
              {(Object.keys(STATUS_LABELS) as OrderStatus[]).map((s) => (
                <div key={s} className="flex items-center justify-between border-b border-line py-3 text-[14.5px] last:border-b-0">
                  <span>{STATUS_LABELS[s]}</span>
                  <b className="tabular">{data.statusCounts[s] ?? 0}</b>
                </div>
              ))}
            </div>
          </section>
          {data.topProducts.length > 0 && (
            <section className="px-4">
              <h2 className="mb-3 text-[17px] font-bold">Top mahsulotlar</h2>
              <div className="rounded-2xl bg-bg2 px-4">
                {data.topProducts.map((p, i) => (
                  <Link key={p.product_id} href={`/admin/products/${p.product_id}`} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
                    <span className="w-4 text-[13px] font-bold text-faint">{i + 1}</span>
                    <div className="w-10 shrink-0">
                      <Img image={p.image ? { url: p.image } : null} aspect="3/4" rounded="rounded-lg" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[14px] font-medium">{p.title}</div>
                      <div className="text-[12.5px] text-muted">{p.qty} dona sotildi</div>
                    </div>
                    <div className="text-[13.5px] font-semibold tabular">{formatMoney(p.revenue)}</div>
                  </Link>
                ))}
              </div>
            </section>
          )}
          <section className="px-4">
            <div className="rounded-2xl bg-bg2 p-4 text-[14px]">
              <div className="flex justify-between">
                <span className="text-muted">Bot obunachilari</span>
                <b>{data.users.subscribers}</b>
              </div>
              <p className="mt-1 text-[12.5px] text-faint">Reklama xabarini qabul qila oladigan mijozlar soni</p>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
