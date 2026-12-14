"use client";

import useSWR from "swr";
import { useRouter } from "next/navigation";
import { Package, Smartphone } from "lucide-react";
import type { Order } from "@/lib/types";
import { fetcher } from "@/lib/client/api";
import { inTelegram } from "@/lib/client/tg";
import { OrderCard } from "@/components/shop/OrderBits";
import { Button } from "@/components/ui/Button";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { useT } from "@/lib/client/lang";

export default function OrdersPage() {
  const router = useRouter();
  const { data, error, isLoading } = useSWR<{ orders: Order[] }>(inTelegram() ? "/api/orders" : null, fetcher);
  const { t } = useT();

  if (!inTelegram()) {
    return (
      <EmptyState
        icon={<Smartphone className="size-9" strokeWidth={1.5} />}
        title={t.common.openInTelegram}
        text={t.orders.telegramOnly}
      />
    );
  }

  return (
    <main className="page mx-auto max-w-[640px] pb-8">
      <h1 className="px-4 pt-4 pb-4 text-[26px] font-extrabold tracking-[-0.02em]">{t.orders.title}</h1>
      {isLoading ? (
        <div className="space-y-3 px-4">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-[124px]" />
          ))}
        </div>
      ) : error ? (
        <EmptyState icon={<Package className="size-9" strokeWidth={1.5} />} title={t.orders.loadFail} text={error.message} />
      ) : !data?.orders.length ? (
        <EmptyState
          icon={<Package className="size-9" strokeWidth={1.5} />}
          title={t.orders.emptyTitle}
          text={t.orders.emptyText}
          action={<Button onClick={() => router.push("/")}>{t.cart.startShopping}</Button>}
        />
      ) : (
        <div className="space-y-3 px-4">
          {data.orders.map((o) => (
            <OrderCard key={o.id} order={o} href={`/orders/${o.id}`} />
          ))}
        </div>
      )}
    </main>
  );
}
