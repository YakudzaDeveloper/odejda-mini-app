"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import useSWR from "swr";
import { type ReactNode, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, Ellipsis, ImagePlus, Languages, LayoutDashboard, LoaderCircle, Package, Shirt, X } from "lucide-react";
import type { ImageAsset } from "@/lib/types";
import { formatShortDay } from "@/lib/shared";
import { type Lang, TRANSLATABLE_LANGS } from "@/lib/i18n";
import { getT, useT } from "@/lib/client/lang";
import { fetcher, errorMessage } from "@/lib/client/api";
import { uploadImageAsset } from "@/lib/client/image";
import { toast } from "@/lib/client/store";
import { haptic } from "@/lib/client/tg";
import { Img } from "@/components/ui/Img";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/misc";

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
  { href: "/admin", key: "home", icon: LayoutDashboard },
  { href: "/admin/orders", key: "orders", icon: Package },
  { href: "/admin/products", key: "products", icon: Shirt },
  { href: "/admin/more", key: "more", icon: Ellipsis },
] as const;

export const ADMIN_ROOTS = new Set<string>(TABS.map((t) => t.href));

export function AdminTabBar() {
  const pathname = usePathname();
  const { data } = useOverview();
  const badge = (data?.stats.pending.review ?? 0) + (data?.stats.pending.awaiting ?? 0);
  const { t: tr } = useT();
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
              <span className={`text-[10.5px] leading-none ${active ? "font-semibold" : "font-medium"}`}>{tr.admin.tabs[t.key]}</span>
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

/** Qisqa summa (joriy tilda): 1 250 000 -> "1,3 mln" */
export function shortMoney(n: number): string {
  return getT().shortMoney(n);
}

/** Oddiy ustunli diagramma (tushum) */
export function RevenueChart({ daily }: { daily: Stats["daily"] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...daily.map((d) => d.revenue));
  const show = active ?? daily.length - 1;
  const cur = daily[show];
  const step = daily.length > 14 ? Math.ceil(daily.length / 7) : 1;
  const { t, money } = useT();
  return (
    <div className="rounded-2xl bg-bg2 p-4">
      <div className="flex items-baseline justify-between">
        <div>
          <div className="text-[12.5px] text-muted">{t.admin.chart.dayRevenue(cur ? formatShortDay(cur.day) : "")}</div>
          <div className="text-[20px] font-extrabold tabular">{cur ? money(cur.revenue) : "—"}</div>
        </div>
        <div className="text-right text-[12.5px] text-muted">{t.admin.chart.orders(cur?.orders ?? 0)}</div>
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
  label,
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
  const { t } = useT();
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
            aria-label={t.admin.image.remove}
            className="absolute top-2 right-2 flex size-8 items-center justify-center rounded-full bg-black/60 text-white"
          >
            <X className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => ref.current?.click()}
            className="absolute bottom-2 left-2 rounded-xl bg-black/60 px-3 py-1.5 text-[13px] font-semibold text-white"
          >
            {t.admin.image.replace}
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
          <span className="text-[14px] font-medium">{busy ? t.admin.image.uploading : (label ?? t.admin.image.upload)}</span>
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
  const { t } = useT();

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
                {t.admin.image.main}
              </span>
            )}
            <button
              type="button"
              aria-label={t.common.delete}
              onClick={() => onChange(value.filter((_, k) => k !== i))}
              className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full bg-black/60 text-white"
            >
              <X className="size-4" />
            </button>
            <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between">
              <button
                type="button"
                aria-label={t.common.left}
                disabled={i === 0}
                onClick={() => move(i, -1)}
                className="flex size-7 items-center justify-center rounded-full bg-black/60 text-white disabled:opacity-0"
              >
                <ArrowLeft className="size-4" />
              </button>
              <button
                type="button"
                aria-label={t.common.right}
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
            <span className="text-[12.5px] font-medium">{t.admin.image.add}</span>
          </button>
        )}
      </div>
      <p className="mt-2 text-[12.5px] text-faint">{t.admin.image.hint}</p>
    </div>
  );
}

// ---------------- Kontent tarjimalari (admin formalar uchun) ----------------

export type I18nValue<K extends string> = Partial<Record<Lang, Partial<Record<K, string>>>>;

const TAB_NAMES: Record<Lang, string> = { uz: "Oʻzbekcha", kaa: "Qaraqalpaq", ru: "Русский", en: "English" };

function filledLangs<K extends string>(value: I18nValue<K> | undefined, keys: K[]): Lang[] {
  return TRANSLATABLE_LANGS.filter((l) => keys.some((k) => value?.[l]?.[k]?.trim()));
}

/**
 * "Boshqa tillarda" bloki: qaraqalpaq, rus va ingliz tilidagi matnlar.
 * Bo'sh qolgan maydon o'rniga mijozga asosiy (o'zbekcha) matn ko'rsatiladi.
 */
export function TranslationsEditor<K extends string>({
  value,
  onChange,
  fields,
  title,
  hint,
}: {
  value: I18nValue<K> | undefined;
  onChange: (v: I18nValue<K>) => void;
  fields: { key: K; label: string; base?: string | null; multiline?: boolean }[];
  title?: string;
  hint?: string;
}) {
  const { t } = useT();
  const keys = fields.map((f) => f.key);
  const filled = filledLangs(value, keys);
  const [open, setOpen] = useState(filled.length > 0);
  const [tab, setTab] = useState<Lang>(TRANSLATABLE_LANGS[0]);
  const set = (k: K, text: string) => {
    const next: I18nValue<K> = { ...(value ?? {}) };
    next[tab] = { ...(next[tab] ?? {}), [k]: text } as Partial<Record<K, string>>;
    onChange(next);
  };
  return (
    <div className="rounded-2xl border border-line">
      <button
        type="button"
        onClick={() => {
          haptic.select();
          setOpen((o) => !o);
        }}
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
      >
        <Languages className="size-5 shrink-0 text-muted" />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">{title ?? t.admin.translations}</span>
          <span className="block text-[12.5px] text-muted">
            {TRANSLATABLE_LANGS.map((l) => (
              <span key={l} className={`mr-2 font-semibold ${filled.includes(l) ? "text-success" : "text-faint"}`}>
                {filled.includes(l) ? "✓ " : ""}
                {l === "kaa" ? "QQ" : l.toUpperCase()}
              </span>
            ))}
          </span>
        </span>
        <ChevronDown className={`size-5 shrink-0 text-faint transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="space-y-3 px-4 pb-4">
          <p className="text-[12.5px] text-faint">{hint ?? t.admin.translationsHint}</p>
          <Segmented
            value={tab}
            onChange={setTab}
            options={TRANSLATABLE_LANGS.map((l) => ({ value: l, label: TAB_NAMES[l] }))}
          />
          {fields.map((f) => {
            const v = value?.[tab]?.[f.key] ?? "";
            const ph = f.base?.trim() || "";
            return (
              <Field key={`${tab}-${f.key}`} label={f.label}>
                {f.multiline ? (
                  <Textarea value={v} placeholder={ph} rows={3} onChange={(e) => set(f.key, e.target.value)} />
                ) : (
                  <Input value={v} placeholder={ph} onChange={(e) => set(f.key, e.target.value)} />
                )}
              </Field>
            );
          })}
        </div>
      )}
    </div>
  );
}
