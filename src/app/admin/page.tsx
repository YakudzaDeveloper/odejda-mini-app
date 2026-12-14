"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChartColumn, ChevronRight, CircleCheck, Circle, Hourglass, PackageCheck, Plus, ReceiptText, Sparkles, Store, TriangleAlert } from "lucide-react";
import { formatMoney } from "@/lib/shared";
import { api, errorMessage } from "@/lib/client/api";
import { toast, useCatalog, useSession } from "@/lib/client/store";
import { confirmDialog, haptic } from "@/lib/client/tg";
import { AdminHeader, RevenueChart, StatCard, shortMoney, useOverview } from "@/components/admin/bits";
import { OrderCard } from "@/components/shop/OrderBits";
import { Button } from "@/components/ui/Button";
import { Img } from "@/components/ui/Img";
import { PageSpinner, SectionTitle } from "@/components/ui/misc";

export default function AdminDashboard() {
  const router = useRouter();
  const { data, mutate } = useOverview();
  const session = useSession((s) => s.session);
  const storeName = useCatalog((s) => s.catalog?.settings.storeName);
  const [deleting, setDeleting] = useState(false);

  if (!data) return <PageSpinner />;
  const { stats, checklist } = data;
  const doneCount = checklist.filter((c) => c.done).length;
  const attention = [
    { label: "Chekni tekshirish", n: stats.pending.review, icon: ReceiptText, href: "/admin/orders?group=new", tone: "text-info" },
    { label: "Toʻlov kutilmoqda", n: stats.pending.awaiting, icon: Hourglass, href: "/admin/orders?group=new", tone: "text-warning" },
    { label: "Joʻnatish kerak", n: stats.pending.toShip, icon: PackageCheck, href: "/admin/orders?group=active", tone: "text-success" },
  ];

  return (
    <main className="page space-y-6">
      <AdminHeader
        title={`Salom, ${session?.user.firstName ?? "admin"} 👋`}
        subtitle={`${storeName ?? "Doʻkon"} boshqaruv paneli`}
        action={
          <Link href="/" className="pressable flex size-11 items-center justify-center rounded-2xl bg-bg2" aria-label="Doʻkonni koʻrish">
            <Store className="size-5" />
          </Link>
        }
      />

      {data.demoProducts > 0 && (
        <div className="mx-4 rounded-2xl border border-dashed border-[#f5a524] bg-[color-mix(in_srgb,#f5a524_10%,transparent)] p-4">
          <div className="flex gap-3">
            <Sparkles className="mt-0.5 size-5 shrink-0 text-[#d48806]" />
            <p className="text-[14px] leading-snug">
              Doʻkonda <b>{data.demoProducts} ta namuna mahsulot</b> bor. Ular faqat adminlarga koʻrinadi va dizaynni koʻrsatish uchun
              qoʻshilgan. Oʻz mahsulotlaringizni qoʻshgach, ularni oʻchiring.
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            className="mt-3"
            loading={deleting}
            onClick={async () => {
              if (!(await confirmDialog("Barcha namuna mahsulotlar, kategoriyalar va bannerlar oʻchirilsinmi?"))) return;
              setDeleting(true);
              try {
                await api("/api/admin/demo", { method: "DELETE" });
                haptic.success();
                toast.success("Namuna maʼlumotlar oʻchirildi");
                useCatalog.getState().load({ fresh: true });
                mutate();
              } catch (err) {
                toast.error(errorMessage(err));
              } finally {
                setDeleting(false);
              }
            }}
          >
            Namunalarni oʻchirish
          </Button>
        </div>
      )}

      {doneCount < checklist.length && (
        <section className="mx-4 rounded-2xl bg-bg2 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-bold">Doʻkonni ishga tushirish</h2>
            <span className="text-[13px] font-semibold text-muted tabular">
              {doneCount}/{checklist.length}
            </span>
          </div>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-success transition-all" style={{ width: `${(doneCount / checklist.length) * 100}%` }} />
          </div>
          <div className="mt-2">
            {checklist.map((c) => (
              <Link
                key={c.key}
                href={c.href}
                className={`flex items-center gap-3 border-b border-line py-3 last:border-b-0 ${c.done ? "pointer-events-none" : ""}`}
              >
                {c.done ? (
                  <CircleCheck className="size-5 shrink-0 text-success" />
                ) : (
                  <Circle className="size-5 shrink-0 text-faint" />
                )}
                <span className={`flex-1 text-[14.5px] ${c.done ? "text-muted line-through" : "font-medium"}`}>{c.label}</span>
                {!c.done && <ChevronRight className="size-4 text-faint" />}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="grid grid-cols-3 gap-2 px-4">
        {attention.map((a) => {
          const Icon = a.icon;
          return (
            <Link key={a.label} href={a.href} className="pressable rounded-2xl bg-bg2 p-3">
              <Icon className={`size-5 ${a.tone}`} />
              <div className="mt-2 text-[22px] leading-none font-extrabold tabular">{a.n}</div>
              <div className="mt-1 text-[11.5px] leading-tight text-muted">{a.label}</div>
            </Link>
          );
        })}
      </section>

      {data.lowStock > 0 && (
        <Link href="/admin/products?filter=low" className="pressable mx-4 flex items-center gap-3 rounded-2xl bg-[color-mix(in_srgb,var(--warning)_12%,transparent)] p-4">
          <TriangleAlert className="size-5 shrink-0 text-warning" />
          <span className="flex-1 text-[14px]">
            <b>{data.lowStock} ta mahsulot</b> tugab qolmoqda — qoldiqni toʻldiring
          </span>
          <ChevronRight className="size-4 text-faint" />
        </Link>
      )}

      <section className="space-y-2 px-4">
        <div className="grid grid-cols-2 gap-2">
          <StatCard tone="accent" label="Bugungi tushum" value={`${shortMoney(stats.today.revenue)} soʻm`} hint={`${stats.today.orders} ta buyurtma`} />
          <StatCard label="7 kunlik tushum" value={`${shortMoney(stats.revenue)} soʻm`} hint={`${stats.orders} ta buyurtma`} />
          <StatCard label="Oʻrtacha chek" value={`${shortMoney(stats.avgOrder)} soʻm`} />
          <StatCard label="Mijozlar" value={stats.users.total} hint={`+${stats.users.newUsers} ta yangi (7 kun)`} />
        </div>
        <RevenueChart daily={stats.daily} />
        <Link href="/admin/stats" className="pressable flex h-12 items-center justify-center gap-2 rounded-2xl bg-bg2 text-[14.5px] font-semibold">
          <ChartColumn className="size-[18px]" />
          Batafsil statistika
        </Link>
      </section>

      {stats.topProducts.length > 0 && (
        <section>
          <SectionTitle title="Eng koʻp sotilganlar (7 kun)" />
          <div className="mx-4 rounded-2xl bg-bg2 px-4">
            {stats.topProducts.map((p, i) => (
              <Link key={p.product_id} href={`/admin/products/${p.product_id}`} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
                <span className="w-4 text-[13px] font-bold text-faint">{i + 1}</span>
                <div className="w-10 shrink-0">
                  <Img image={p.image ? { url: p.image } : null} aspect="3/4" rounded="rounded-lg" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-medium">{p.title}</div>
                  <div className="text-[12.5px] text-muted">{p.qty} dona · {formatMoney(p.revenue)}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <SectionTitle
          title="Faol buyurtmalar"
          action={
            <Link href="/admin/orders" className="text-[14px] font-medium text-muted">
              Barchasi
            </Link>
          }
        />
        {data.recentOrders.length ? (
          <div className="space-y-2 px-4">
            {data.recentOrders.map((o) => (
              <OrderCard key={o.id} order={o} href={`/admin/orders/${o.id}`} />
            ))}
          </div>
        ) : (
          <p className="px-4 text-[14px] text-muted">Hozircha faol buyurtmalar yoʻq.</p>
        )}
      </section>

      <div className="px-4">
        <Button block size="lg" icon={<Plus className="size-5" />} onClick={() => router.push("/admin/products/new")}>
          Mahsulot qoʻshish
        </Button>
      </div>
    </main>
  );
}
