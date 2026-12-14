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

export default function OrdersPage() {
  const router = useRouter();
  const { data, error, isLoading } = useSWR<{ orders: Order[] }>(inTelegram() ? "/api/orders" : null, fetcher);

  if (!inTelegram()) {
    return (
      <EmptyState
        icon={<Smartphone className="size-9" strokeWidth={1.5} />}
        title="Telegram orqali oching"
        text="Buyurtmalaringizni koʻrish uchun doʻkonni Telegram botimiz orqali oching."
      />
    );
  }

  return (
    <main className="page mx-auto max-w-[640px] pb-8">
      <h1 className="px-4 pt-4 pb-4 text-[26px] font-extrabold tracking-[-0.02em]">Buyurtmalarim</h1>
      {isLoading ? (
        <div className="space-y-3 px-4">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-[124px]" />
          ))}
        </div>
      ) : error ? (
        <EmptyState icon={<Package className="size-9" strokeWidth={1.5} />} title="Yuklab boʻlmadi" text={error.message} />
      ) : !data?.orders.length ? (
        <EmptyState
          icon={<Package className="size-9" strokeWidth={1.5} />}
          title="Hali buyurtmalar yoʻq"
          text="Birinchi xaridingizni qiling — buyurtmalar shu yerda koʻrinadi."
          action={<Button onClick={() => router.push("/")}>Xaridni boshlash</Button>}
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
