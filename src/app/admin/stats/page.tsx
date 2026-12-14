"use client";

import useSWR from "swr";
import Link from "next/link";
import { useState } from "react";
import { STATUS_LABELS } from "@/lib/shared";
import { currency } from "@/lib/i18n";
import { useT } from "@/lib/client/lang";
import type { OrderStatus } from "@/lib/types";
import { fetcher } from "@/lib/client/api";
import { AdminHeader, RevenueChart, StatCard, type Stats, shortMoney } from "@/components/admin/bits";
import { Img } from "@/components/ui/Img";
import { PageSpinner, Segmented } from "@/components/ui/misc";

export default function StatsPage() {
  const [days, setDays] = useState<"7" | "30" | "90">("30");
  const { data } = useSWR<Stats>(`/api/admin/stats?days=${days}`, fetcher, { keepPreviousData: true });
  const { t, lang, money: formatMoney } = useT();
  const s = t.admin.stats;
  const cur = currency(lang);
  return (
    <main className="page space-y-5">
      <AdminHeader title={s.title} />
      <div className="px-4">
        <Segmented
          value={days}
          onChange={setDays}
          options={[
            { value: "7", label: s.days(7) },
            { value: "30", label: s.days(30) },
            { value: "90", label: s.days(90) },
          ]}
        />
      </div>
      {!data ? (
        <PageSpinner />
      ) : (
        <>
          <section className="grid grid-cols-2 gap-2 px-4">
            <StatCard
              tone="accent"
              label={s.revenue}
              value={`${shortMoney(data.revenue)} ${cur}`}
              hint={t.admin.dash.ordersCount(data.orders)}
            />
            <StatCard label={s.avgOrder} value={`${shortMoney(data.avgOrder)} ${cur}`} />
            <StatCard label={s.buyers} value={data.buyers} hint={s.buyersHint} />
            <StatCard label={s.newUsers} value={data.users.newUsers} hint={s.totalUsers(data.users.total)} />
          </section>
          <section className="px-4">
            <RevenueChart daily={data.daily} />
          </section>
          <section className="px-4">
            <h2 className="mb-3 text-[17px] font-bold">{s.statuses}</h2>
            <div className="rounded-2xl bg-bg2 px-4">
              {(Object.keys(STATUS_LABELS) as OrderStatus[]).map((st) => (
                <div key={st} className="flex items-center justify-between border-b border-line py-3 text-[14.5px] last:border-b-0">
                  <span>{t.status[st]}</span>
                  <b className="tabular">{data.statusCounts[st] ?? 0}</b>
                </div>
              ))}
            </div>
          </section>
          {data.topProducts.length > 0 && (
            <section className="px-4">
              <h2 className="mb-3 text-[17px] font-bold">{s.top}</h2>
              <div className="rounded-2xl bg-bg2 px-4">
                {data.topProducts.map((p, i) => (
                  <Link key={p.product_id} href={`/admin/products/${p.product_id}`} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
                    <span className="w-4 text-[13px] font-bold text-faint">{i + 1}</span>
                    <div className="w-10 shrink-0">
                      <Img image={p.image ? { url: p.image } : null} aspect="3/4" rounded="rounded-lg" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[14px] font-medium">{p.title}</div>
                      <div className="text-[12.5px] text-muted">{s.soldQty(p.qty)}</div>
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
                <span className="text-muted">{s.subscribers}</span>
                <b>{data.users.subscribers}</b>
              </div>
              <p className="mt-1 text-[12.5px] text-faint">{s.subscribersHint}</p>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
