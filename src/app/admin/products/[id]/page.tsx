"use client";

import useSWR from "swr";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpToLine, Eye, Minus, Palette, Plus, Trash2, X } from "lucide-react";
import type { ImageAsset, Product } from "@/lib/types";
import { COLOR_PRESETS, SIZE_PRESETS, discountPercent } from "@/lib/shared";
import { useT } from "@/lib/client/lang";
import { api, errorMessage, fetcher } from "@/lib/client/api";
import { toast, useCatalog } from "@/lib/client/store";
import { confirmDialog, haptic } from "@/lib/client/tg";
import { markReplace } from "@/components/telegram/AppRoot";
import { MainButton } from "@/components/telegram/MainButton";
import { type I18nValue, ImagesEditor, TranslationsEditor } from "@/components/admin/bits";
import { Button } from "@/components/ui/Button";
import { Field, Input, MoneyInput, Select, Textarea } from "@/components/ui/Field";
import { Chip, PageSpinner, Switch } from "@/components/ui/misc";

type AdminProduct = Product & { isActive: boolean };
type VariantRow = { key: string; size: string; stock: number };

type Form = {
  title: string;
  description: string;
  categoryId: number | null;
  price: number | null;
  oldPrice: number | null;
  colorName: string;
  colorHex: string | null;
  images: ImageAsset[];
  tags: string[];
  isActive: boolean;
  variants: VariantRow[];
  i18n: I18nValue<"title" | "description">;
};

let seq = 0;
const row = (size = "", stock = 1): VariantRow => ({ key: `v${++seq}`, size, stock });

const EMPTY: Form = {
  title: "",
  description: "",
  categoryId: null,
  price: null,
  oldPrice: null,
  colorName: "",
  colorHex: null,
  images: [],
  tags: [],
  isActive: true,
  variants: [],
  i18n: {},
};

export default function ProductEditPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const isNew = id === "new";
  const { data, error } = useSWR<{ product: AdminProduct }>(isNew ? null : `/api/admin/products/${id}`, fetcher, {
    revalidateOnFocus: false,
  });
  const { data: cats } = useSWR<{ categories: { id: number; name: string }[] }>("/api/admin/categories", fetcher);
  const [form, setForm] = useState<Form>(EMPTY);
  const [oneSize, setOneSize] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const loaded = useRef(false);
  const { t, money: formatMoney, color } = useT();
  const pt = t.admin.product;

  useEffect(() => {
    if (isNew || !data || loaded.current) return;
    loaded.current = true;
    const p = data.product;
    const single = p.variants.length === 1 && p.variants[0].size === "";
    setOneSize(single);
    setForm({
      title: p.title,
      description: p.description,
      categoryId: p.categoryId,
      price: p.price,
      oldPrice: p.oldPrice,
      colorName: p.colorName ?? "",
      colorHex: p.colorHex,
      images: p.images,
      tags: p.tags,
      isActive: p.isActive,
      variants: p.variants.map((v) => row(v.size, v.stock)),
      i18n: p.i18n ?? {},
    });
  }, [data, isNew]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k as string]) setErrors((e) => ({ ...e, [k]: "" }));
  };

  const totalStock = useMemo(() => form.variants.reduce((s, v) => s + (v.stock || 0), 0), [form.variants]);
  const off = form.price && form.oldPrice ? discountPercent(form.price, form.oldPrice) : 0;

  if (!isNew && error) return <div className="p-6 text-center text-muted">{error.message}</div>;
  if (!isNew && !data) return <PageSpinner />;

  const addPreset = (sizes: string[]) => {
    const existing = new Set(form.variants.map((v) => v.size.toUpperCase()));
    const added = sizes.filter((s) => !existing.has(s.toUpperCase())).map((s) => row(s, 1));
    set("variants", [...form.variants.filter((v) => v.size.trim()), ...added]);
    setOneSize(false);
    haptic.select();
  };

  const save = async () => {
    const e: Record<string, string> = {};
    if (form.title.trim().length < 2) e.title = pt.errTitle;
    if (!form.price) e.price = pt.errPrice;
    if (!oneSize && !form.variants.some((v) => v.size.trim())) e.variants = pt.errSizes;
    if (oneSize && form.variants.length === 0) e.variants = pt.errStock;
    setErrors(e);
    if (Object.keys(e).length) {
      haptic.error();
      toast.error(Object.values(e)[0]);
      return;
    }
    setSaving(true);
    try {
      const variants = oneSize
        ? [{ size: "", stock: form.variants[0]?.stock ?? 0 }]
        : form.variants.filter((v) => v.size.trim()).map((v) => ({ size: v.size.trim(), stock: v.stock || 0 }));
      const body = {
        title: form.title.trim(),
        description: form.description.trim(),
        categoryId: form.categoryId,
        price: form.price,
        oldPrice: form.oldPrice && form.oldPrice > (form.price ?? 0) ? form.oldPrice : null,
        colorName: form.colorName.trim() || null,
        colorHex: form.colorName.trim() ? form.colorHex : null,
        images: form.images,
        tags: form.tags,
        isActive: form.isActive,
        variants,
        i18n: form.i18n,
      };
      const res = isNew
        ? await api<{ product: AdminProduct }>("/api/admin/products", { body })
        : await api<{ product: AdminProduct }>(`/api/admin/products/${id}`, { method: "PUT", body });
      haptic.success();
      toast.success(isNew ? pt.added : t.common.saved);
      useCatalog.getState().markDirty();
      useCatalog.getState().load({ fresh: true });
      if (isNew) {
        markReplace();
        router.replace(`/admin/products/${res.product.id}`);
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const action = async (kind: "color" | "top" | "delete") => {
    if (kind === "delete" && !(await confirmDialog(pt.deleteConfirm))) return;
    setBusy(kind);
    try {
      if (kind === "delete") {
        await api(`/api/admin/products/${id}`, { method: "DELETE" });
        toast.show(pt.deleted);
        useCatalog.getState().load({ fresh: true });
        markReplace();
        router.replace("/admin/products");
      } else if (kind === "top") {
        await api(`/api/admin/products/${id}/top`, { method: "POST", body: {} });
        toast.success(pt.movedTop);
        useCatalog.getState().load({ fresh: true });
      } else {
        const res = await api<{ product: AdminProduct }>(`/api/admin/products/${id}/color`, { method: "POST", body: {} });
        toast.success(pt.colorCreated);
        router.push(`/admin/products/${res.product.id}`);
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <main className="page space-y-6 px-4 pt-4 pb-8">
      <h1 className="text-[26px] font-extrabold tracking-[-0.02em]">{isNew ? pt.newTitle : pt.editTitle}</h1>

      <section>
        <h2 className="mb-2.5 text-[15px] font-semibold">{pt.photos}</h2>
        <ImagesEditor value={form.images} onChange={(v) => set("images", v)} />
      </section>

      <section className="space-y-3">
        <Field label={pt.name} error={errors.title}>
          <Input value={form.title} invalid={!!errors.title} onChange={(e) => set("title", e.target.value)} placeholder={pt.namePh} />
        </Field>
        <Field label={pt.category} hint={cats && !cats.categories.length ? pt.createCategoryHint : undefined}>
          <Select
            value={form.categoryId ? String(form.categoryId) : ""}
            onChange={(v) => set("categoryId", v ? Number(v) : null)}
            placeholder={pt.noCategory}
            options={(cats?.categories ?? []).map((c) => ({ value: String(c.id), label: c.name }))}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={pt.price} error={errors.price}>
            <MoneyInput value={form.price} invalid={!!errors.price} onChange={(v) => set("price", v)} />
          </Field>
          <Field label={pt.oldPrice} hint={off > 0 ? pt.discountHint(off) : pt.optional}>
            <MoneyInput value={form.oldPrice} onChange={(v) => set("oldPrice", v)} />
          </Field>
        </div>
      </section>

      <section>
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold">{pt.sizesStock}</h2>
          <span className="text-[13px] text-muted">{pt.total(oneSize ? (form.variants[0]?.stock ?? 0) : totalStock)}</span>
        </div>
        <div className="scrollbar-none -mx-4 mb-3 flex gap-2 overflow-x-auto px-4">
          {SIZE_PRESETS.map((p) => (
            <Chip key={p.label} onClick={() => addPreset(p.sizes)}>
              + {pt.presets[p.label] ?? p.label}
            </Chip>
          ))}
          <Chip
            active={oneSize}
            onClick={() => {
              const next = !oneSize;
              setOneSize(next);
              set("variants", next ? [row("", totalStock || 1)] : []);
            }}
          >
            {pt.oneSize}
          </Chip>
        </div>
        {oneSize ? (
          <div className="flex items-center justify-between rounded-2xl bg-bg2 px-4 py-3">
            <span className="text-[15px] font-medium">{pt.stockCount}</span>
            <QtyInput value={form.variants[0]?.stock ?? 0} onChange={(v) => set("variants", [row("", v)])} />
          </div>
        ) : (
          <div className="space-y-2">
            {form.variants.map((v, i) => (
              <div key={v.key} className="flex items-center gap-2 rounded-2xl bg-bg2 py-2 pr-2 pl-2">
                <input
                  value={v.size}
                  onChange={(e) => {
                    const next = [...form.variants];
                    next[i] = { ...v, size: e.target.value.slice(0, 12) };
                    set("variants", next);
                  }}
                  placeholder={pt.sizePh}
                  className="h-10 w-20 rounded-xl bg-card text-center text-[16px] font-semibold outline-none"
                />
                <span className={`flex-1 text-[13px] ${v.stock === 0 ? "text-danger" : "text-muted"}`}>
                  {v.stock === 0 ? pt.outOfStock : pt.pcs}
                </span>
                <QtyInput
                  value={v.stock}
                  onChange={(n) => {
                    const next = [...form.variants];
                    next[i] = { ...v, stock: n };
                    set("variants", next);
                  }}
                />
                <button
                  type="button"
                  aria-label={t.common.delete}
                  onClick={() => set("variants", form.variants.filter((_, k) => k !== i))}
                  className="flex size-9 items-center justify-center rounded-full text-faint"
                >
                  <X className="size-[18px]" />
                </button>
              </div>
            ))}
            <Button variant="secondary" block icon={<Plus className="size-[18px]" />} onClick={() => set("variants", [...form.variants, row("", 1)])}>
              {pt.addSize}
            </Button>
          </div>
        )}
        {errors.variants && <p className="mt-2 px-1 text-[13px] text-danger">{errors.variants}</p>}
      </section>

      <section>
        <h2 className="mb-2.5 text-[15px] font-semibold">{pt.color}</h2>
        <div className="flex flex-wrap gap-2.5">
          {COLOR_PRESETS.map((c) => (
            <button
              key={c.hex}
              type="button"
              aria-label={color(c.name)}
              onClick={() => {
                haptic.select();
                setForm((f) => ({ ...f, colorName: color(c.name), colorHex: c.hex }));
              }}
              className={`rounded-full p-[3px] ring-2 ${form.colorHex === c.hex ? "ring-text" : "ring-transparent"}`}
            >
              <span className="block size-8 rounded-full border border-black/10" style={{ background: c.hex }} />
            </button>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <Input value={form.colorName} onChange={(e) => set("colorName", e.target.value)} placeholder={pt.colorNamePh} />
          <label className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-bg2">
            <Palette className="size-5 text-muted" />
            <input
              type="color"
              value={form.colorHex ?? "#111111"}
              onChange={(e) => set("colorHex", e.target.value)}
              className="absolute inset-0 opacity-0"
              aria-label={pt.pickColor}
            />
          </label>
        </div>
      </section>

      <section>
        <Field label={pt.description}>
          <Textarea
            rows={4}
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
            placeholder={pt.descriptionPh}
          />
        </Field>
      </section>

      <TranslationsEditor
        value={form.i18n}
        onChange={(v) => set("i18n", v)}
        fields={[
          { key: "title", label: pt.titleLabel, base: form.title },
          { key: "description", label: pt.descriptionLabel, base: form.description, multiline: true },
        ]}
      />

      <section className="divide-y divide-line rounded-2xl bg-bg2 px-4">
        <label className="flex h-14 items-center justify-between">
          <span className="text-[15px] font-medium">{pt.visible}</span>
          <Switch checked={form.isActive} onChange={(v) => set("isActive", v)} />
        </label>
        <label className="flex h-14 items-center justify-between">
          <span className="text-[15px] font-medium">{pt.tagNew}</span>
          <Switch
            checked={form.tags.includes("new")}
            onChange={(v) => set("tags", v ? [...form.tags, "new"] : form.tags.filter((x) => x !== "new"))}
          />
        </label>
        <label className="flex h-14 items-center justify-between">
          <span className="text-[15px] font-medium">{pt.tagHit}</span>
          <Switch
            checked={form.tags.includes("hit")}
            onChange={(v) => set("tags", v ? [...form.tags, "hit"] : form.tags.filter((x) => x !== "hit"))}
          />
        </label>
      </section>

      {!isNew && (
        <section className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" icon={<Eye className="size-[18px]" />} onClick={() => router.push(`/product/${id}`)}>
              {pt.view}
            </Button>
            <Button variant="secondary" loading={busy === "top"} icon={<ArrowUpToLine className="size-[18px]" />} onClick={() => action("top")}>
              {pt.toTop}
            </Button>
          </div>
          <Button block variant="secondary" loading={busy === "color"} icon={<Palette className="size-[18px]" />} onClick={() => action("color")}>
            {pt.addColor}
          </Button>
          <Button block variant="danger" loading={busy === "delete"} icon={<Trash2 className="size-[18px]" />} onClick={() => action("delete")}>
            {pt.deleteProduct}
          </Button>
        </section>
      )}

      {form.price ? (
        <p className="text-center text-[12.5px] text-faint">{pt.customerPrice(formatMoney(form.price))}</p>
      ) : null}

      <MainButton text={isNew ? pt.saveNew : t.common.save} onClick={save} loading={saving} />
    </main>
  );
}

function QtyInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const { t } = useT();
  return (
    <div className="inline-flex items-center rounded-full bg-card p-0.5">
      <button
        type="button"
        aria-label={t.common.decrease}
        disabled={value <= 0}
        onClick={() => onChange(Math.max(0, value - 1))}
        className="pressable flex size-8 items-center justify-center rounded-full disabled:opacity-35"
      >
        <Minus className="size-4" />
      </button>
      <input
        inputMode="numeric"
        value={String(value)}
        onFocus={(e) => e.target.select()}
        onChange={(e) => onChange(Math.min(99999, Number(e.target.value.replace(/\D/g, "")) || 0))}
        className="w-11 bg-transparent text-center text-[16px] font-semibold outline-none tabular"
        aria-label={t.admin.product.stockCount}
      />
      <button
        type="button"
        aria-label={t.common.increase}
        onClick={() => onChange(Math.min(99999, value + 1))}
        className="pressable flex size-8 items-center justify-center rounded-full"
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}
