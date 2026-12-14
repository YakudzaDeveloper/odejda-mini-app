"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import useSWR from "swr";
import { type ReactNode, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Ellipsis, ImagePlus, LayoutDashboard, LoaderCircle, Package, Shirt, X } from "lucide-react";
import type { ImageAsset } from "@/lib/types";
import { formatNumber, formatShortDay } from "@/lib/shared";
import { fetcher, errorMessage } from "@/lib/client/api";
import { uploadImageAsset } from "@/lib/client/image";
import { toast } from "@/lib/client/store";
import { haptic } from "@/lib/client/tg";
import { Img } from "@/components/ui/Img";

export type Overview = {
  role: "owner" | "admin";
  stats: Stats;
  checklist: { key: string; done: boolean; label: string; href: string }[];
  demoProducts: number;
  lowStock: number;
  recentOrders: import("@/lib/types").Order[];
  bot: { username: string; name: string; hasMainWebApp: boolean } | null;
};

export type Stats = {
  days: number;
  daily: { day: string; revenue: number; orders: number }[];
  revenue: number;
  orders: number;
  avgOrder: number;
  buyers: number;
  today: { revenue: number; orders: number };
  statusCounts: Record<string, number>;
  topProducts: { product_id: number; title: string; image: string | null; qty: number; revenue: number }[];
  users: { total: number; newUsers: number; subscribers: number };
  pending: { awaiting: number; review: number; toShip: number };
};

export function useOverview() {
  return useSWR<Overview>("/api/admin/overview", fetcher, { refreshInterval: 30000 });
}

const TABS = [
  { href: "/admin", label: "Bosh sahifa", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Buyurtmalar", icon: Package },
  { href: "/admin/products", label: "Mahsulotlar", icon: Shirt },
  { href: "/admin/more", label: "Boshqa", icon: Ellipsis },
];

export const ADMIN_ROOTS = new Set(TABS.map((t) => t.href));

export function AdminTabBar() {
  const pathname = usePathname();
  const { data } = useOverview();
  const badge = (data?.stats.pending.review ?? 0) + (data?.stats.pending.awaiting ?? 0);
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/92 backdrop-blur-xl"
      style={{ paddingBottom: "var(--safe-bottom)" }}
    >
      <div className="mx-auto flex h-[var(--tabbar-h)] max-w-[640px]">
        {TABS.map((t) => {
          const active = t.href === "/admin" ? pathname === "/admin" : pathname.startsWith(t.href);
          const Icon = t.icon;
          const n = t.href === "/admin/orders" ? badge : 0;
          return (
            <Link
              key={t.href}
              href={t.href}
              onClick={() => !active && haptic.select()}
              className={`flex flex-1 flex-col items-center justify-center gap-[3px] ${active ? "text-text" : "text-faint"}`}
            >
              <span className="relative">
                <Icon className="size-[23px]" strokeWidth={active ? 2.3 : 1.8} />
                {n > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-sale px-1 text-[11px] font-bold text-white">
                    {n}
                  </span>
                )}
              </span>
              <span className={`text-[10.5px] leading-none ${active ? "font-semibold" : "font-medium"}`}>{t.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function AdminHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-3 px-4 pt-4 pb-4">
      <div className="min-w-0">
        <h1 className="truncate text-[26px] leading-tight font-extrabold tracking-[-0.02em]">{title}</h1>
        {subtitle && <p className="mt-0.5 text-[14px] text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: "accent";
}) {
  return (
    <div className={`rounded-2xl p-4 ${tone === "accent" ? "bg-accent text-accent-fg" : "bg-bg2"}`}>
      <div className={`text-[12.5px] font-medium ${tone === "accent" ? "opacity-75" : "text-muted"}`}>{label}</div>
      <div className="mt-1 text-[21px] leading-tight font-extrabold tracking-[-0.02em] tabular">{value}</div>
      {hint && <div className={`mt-0.5 text-[12px] ${tone === "accent" ? "opacity-70" : "text-faint"}`}>{hint}</div>}
    </div>
  );
}

export function shortMoney(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1).replace(/\.0$/, "")} mlrd`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")} mln`;
  if (n >= 10_000) return `${Math.round(n / 1000)} ming`;
  return formatNumber(n);
}

/** Oddiy ustunli diagramma (tushum) */
export function RevenueChart({ daily }: { daily: Stats["daily"] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...daily.map((d) => d.revenue));
  const show = active ?? daily.length - 1;
  const cur = daily[show];
  const step = daily.length > 14 ? Math.ceil(daily.length / 7) : 1;
  return (
    <div className="rounded-2xl bg-bg2 p-4">
      <div className="flex items-baseline justify-between">
        <div>
          <div className="text-[12.5px] text-muted">{cur ? formatShortDay(cur.day) : ""} kuni tushum</div>
          <div className="text-[20px] font-extrabold tabular">{cur ? `${formatNumber(cur.revenue)} soʻm` : "—"}</div>
        </div>
        <div className="text-right text-[12.5px] text-muted">{cur?.orders ?? 0} ta buyurtma</div>
      </div>
      <div className="mt-4 flex h-[120px] items-end gap-[3px]" onMouseLeave={() => setActive(null)}>
        {daily.map((d, i) => (
          <button
            key={d.day}
            type="button"
            aria-label={`${d.day}: ${d.revenue}`}
            onClick={() => {
              haptic.select();
              setActive(i);
            }}
            className="group flex h-full flex-1 items-end"
          >
            <span
              className={`block w-full rounded-t-[5px] transition-colors ${i === show ? "bg-accent" : "bg-[color-mix(in_srgb,var(--text)_16%,transparent)]"}`}
              style={{ height: `${Math.max(3, (d.revenue / max) * 100)}%` }}
            />
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex gap-[3px]">
        {daily.map((d, i) => (
          <span key={d.day} className="flex-1 text-center text-[10px] text-faint">
            {i % step === 0 ? formatShortDay(d.day).split(".")[0] : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Bitta rasm tanlash va yuklash */
export function ImagePicker({
  value,
  onChange,
  aspect = "1/1",
  folder = "misc",
  label = "Rasm yuklash",
  className = "",
}: {
  value: ImageAsset | null;
  onChange: (v: ImageAsset | null) => void;
  aspect?: string;
  folder?: string;
  label?: string;
  className?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className={`relative ${className}`}>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setBusy(true);
          try {
            onChange(await uploadImageAsset(file, { folder, maxSide: 1600, thumbSide: 640 }));
            haptic.success();
          } catch (err) {
            toast.error(errorMessage(err));
          } finally {
            setBusy(false);
          }
        }}
      />
      {value ? (
        <div className="relative">
          <Img image={value} aspect={aspect} />
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label="Rasmni olib tashlash"
            className="absolute top-2 right-2 flex size-8 items-center justify-center rounded-full bg-black/60 text-white"
          >
            <X className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => ref.current?.click()}
            className="absolute bottom-2 left-2 rounded-xl bg-black/60 px-3 py-1.5 text-[13px] font-semibold text-white"
          >
            Almashtirish
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => ref.current?.click()}
          className="pressable flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-bg2 text-muted"
          style={{ aspectRatio: aspect }}
        >
          {busy ? <LoaderCircle className="size-7 animate-spin" /> : <ImagePlus className="size-7" strokeWidth={1.6} />}
          <span className="text-[14px] font-medium">{busy ? "Yuklanmoqda..." : label}</span>
        </button>
      )}
      {busy && value && (
        <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/40">
          <LoaderCircle className="size-7 animate-spin text-white" />
        </div>
      )}
    </div>
  );
}

/** Mahsulot rasmlari: bir nechta yuklash, tartiblash, o'chirish */
export function ImagesEditor({ value, onChange }: { value: ImageAsset[]; onChange: (v: ImageAsset[]) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(0);
  const latest = useRef(value);
  latest.current = value;

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    haptic.select();
    onChange(next);
  };

  return (
    <div>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []).slice(0, 12 - value.length);
          e.target.value = "";
          if (!files.length) return;
          setPending((p) => p + files.length);
          for (const file of files) {
            try {
              const asset = await uploadImageAsset(file, { folder: "products" });
              latest.current = [...latest.current, asset];
              onChange(latest.current);
            } catch (err) {
              toast.error(errorMessage(err));
            } finally {
              setPending((p) => p - 1);
            }
          }
          haptic.success();
        }}
      />
      <div className="scrollbar-none -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
        {value.map((img, i) => (
          <div key={img.url} className="relative w-[108px] shrink-0">
            <Img image={img} thumb aspect="3/4" rounded="rounded-xl" />
            {i === 0 && (
              <span className="absolute top-1.5 left-1.5 rounded-md bg-black/65 px-1.5 py-0.5 text-[10.5px] font-semibold text-white">
                Asosiy
              </span>
            )}
            <button
              type="button"
              aria-label="Oʻchirish"
              onClick={() => onChange(value.filter((_, k) => k !== i))}
              className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full bg-black/60 text-white"
            >
              <X className="size-4" />
            </button>
            <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between">
              <button
                type="button"
                aria-label="Chapga"
                disabled={i === 0}
                onClick={() => move(i, -1)}
                className="flex size-7 items-center justify-center rounded-full bg-black/60 text-white disabled:opacity-0"
              >
                <ArrowLeft className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Oʻngga"
                disabled={i === value.length - 1}
                onClick={() => move(i, 1)}
                className="flex size-7 items-center justify-center rounded-full bg-black/60 text-white disabled:opacity-0"
              >
                <ArrowRight className="size-4" />
              </button>
            </div>
          </div>
        ))}
        {Array.from({ length: pending }, (_, i) => (
          <div key={`p${i}`} className="flex aspect-[3/4] w-[108px] shrink-0 items-center justify-center rounded-xl bg-bg2">
            <LoaderCircle className="size-6 animate-spin text-faint" />
          </div>
        ))}
        {value.length + pending < 12 && (
          <button
            type="button"
            onClick={() => ref.current?.click()}
            className="pressable flex aspect-[3/4] w-[108px] shrink-0 flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-line text-muted"
          >
            <ImagePlus className="size-6" strokeWidth={1.6} />
            <span className="text-[12.5px] font-medium">Rasm qoʻshish</span>
          </button>
        )}
      </div>
      <p className="mt-2 text-[12.5px] text-faint">Birinchi rasm — asosiy. Tartibni ← → tugmalari bilan oʻzgartiring.</p>
    </div>
  );
}
