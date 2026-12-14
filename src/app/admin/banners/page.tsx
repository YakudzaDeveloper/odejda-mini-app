"use client";

import useSWR from "swr";
import { useState } from "react";
import { ArrowDown, ArrowUp, Image as ImageIcon, Plus } from "lucide-react";
import type { ImageAsset } from "@/lib/types";
import { api, errorMessage, fetcher } from "@/lib/client/api";
import { toast, useCatalog } from "@/lib/client/store";
import { confirmDialog, haptic } from "@/lib/client/tg";
import { AdminHeader, type I18nValue, ImagePicker, TranslationsEditor } from "@/components/admin/bits";
import { useT } from "@/lib/client/lang";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { Img } from "@/components/ui/Img";
import { Sheet } from "@/components/ui/Sheet";
import { Badge, EmptyState, Skeleton, Switch } from "@/components/ui/misc";

type B = {
  id?: number;
  image: ImageAsset | null;
  title: string;
  subtitle: string;
  link: string | null;
  isActive: boolean;
  isDemo?: boolean;
  i18n?: I18nValue<"title" | "subtitle">;
};

export default function BannersPage() {
  const { data, mutate } = useSWR<{ banners: (B & { id: number; image: ImageAsset })[] }>("/api/admin/banners", fetcher);
  const { data: cats } = useSWR<{ categories: { id: number; name: string }[] }>("/api/admin/categories", fetcher);
  const products = useCatalog((s) => s.catalog?.products ?? []);
  const [edit, setEdit] = useState<B | null>(null);
  const [saving, setSaving] = useState(false);
  const list = data?.banners ?? [];
  const { t, title: productTitle, color, cat } = useT();
  const bt = t.admin.banners;

  const refresh = async () => {
    await mutate();
    useCatalog.getState().load({ fresh: true });
  };

  const move = async (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    haptic.select();
    mutate({ banners: next }, { revalidate: false });
    await api("/api/admin/reorder", { body: { table: "banners", ids: next.map((b) => b.id) } }).catch(() => mutate());
    useCatalog.getState().load({ fresh: true });
  };

  const save = async () => {
    if (!edit?.image) {
      toast.error(bt.errImage);
      return;
    }
    setSaving(true);
    try {
      const body = {
        image: edit.image,
        title: edit.title,
        subtitle: edit.subtitle,
        link: edit.link || null,
        isActive: edit.isActive,
        i18n: edit.i18n ?? {},
      };
      if (edit.id) await api(`/api/admin/banners/${edit.id}`, { method: "PUT", body });
      else await api("/api/admin/banners", { body });
      haptic.success();
      toast.success(t.common.saved);
      setEdit(null);
      refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!edit?.id || !(await confirmDialog(bt.deleteConfirm))) return;
    await api(`/api/admin/banners/${edit.id}`, { method: "DELETE" }).catch((e) => toast.error(errorMessage(e)));
    setEdit(null);
    refresh();
  };

  const linkKind = edit?.link?.startsWith("category:") ? "category" : edit?.link?.startsWith("product:") ? "product" : edit?.link ? "url" : "";

  return (
    <main className="page">
      <AdminHeader
        title={bt.title}
        subtitle={bt.subtitle}
        action={
          <Button icon={<Plus className="size-5" />} onClick={() => setEdit({ image: null, title: "", subtitle: "", link: null, isActive: true })}>
            {t.common.add}
          </Button>
        }
      />
      {!data ? (
        <div className="space-y-3 px-4">
          <Skeleton className="aspect-[2/1]" />
        </div>
      ) : list.length ? (
        <div className="space-y-4 px-4">
          {list.map((b, i) => (
            <div key={b.id} className="rounded-2xl bg-bg2 p-2">
              <button type="button" className="relative block w-full text-left" onClick={() => setEdit(b)}>
                <Img image={b.image} aspect="2/1" rounded="rounded-xl" className={!b.isActive ? "opacity-50" : ""} />
                {(b.title || b.subtitle) && (
                  <div className="absolute inset-0 flex flex-col justify-end rounded-xl bg-gradient-to-t from-black/55 to-transparent p-3 text-white">
                    <div className="text-[17px] font-bold">{b.title}</div>
                    <div className="text-[13px] opacity-85">{b.subtitle}</div>
                  </div>
                )}
              </button>
              <div className="flex items-center gap-2 px-1 pt-2">
                {!b.isActive && <Badge>{t.common.hidden}</Badge>}
                {b.isDemo && <Badge tone="warning">{t.common.demo}</Badge>}
                <div className="ml-auto flex gap-1">
                  <button type="button" aria-label={t.common.up} disabled={i === 0} onClick={() => move(i, -1)} className="flex size-9 items-center justify-center rounded-full bg-card disabled:opacity-30">
                    <ArrowUp className="size-4" />
                  </button>
                  <button type="button" aria-label={t.common.down} disabled={i === list.length - 1} onClick={() => move(i, 1)} className="flex size-9 items-center justify-center rounded-full bg-card disabled:opacity-30">
                    <ArrowDown className="size-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<ImageIcon className="size-9" strokeWidth={1.5} />}
          title={bt.emptyTitle}
          text={bt.emptyText}
          action={<Button onClick={() => setEdit({ image: null, title: "", subtitle: "", link: null, isActive: true })}>{bt.addBanner}</Button>}
        />
      )}

      <Sheet
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.id ? bt.editTitle : bt.newTitle}
        full
        footer={
          <div className="flex gap-2">
            {edit?.id && (
              <Button variant="danger" onClick={remove}>
                {t.common.delete}
              </Button>
            )}
            <Button className="flex-1" size="lg" loading={saving} onClick={save}>
              {t.common.save}
            </Button>
          </div>
        }
      >
        {edit && (
          <div className="space-y-4">
            <Field label={bt.image} hint={bt.imageHint}>
              <ImagePicker value={edit.image} onChange={(v) => setEdit({ ...edit, image: v })} aspect="2/1" folder="banners" label={bt.uploadLabel} />
            </Field>
            <Field label={bt.titleLabel}>
              <Input value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} placeholder={bt.titlePh} />
            </Field>
            <Field label={bt.subtitleLabel}>
              <Input value={edit.subtitle} onChange={(e) => setEdit({ ...edit, subtitle: e.target.value })} placeholder={bt.subtitlePh} />
            </Field>
            <TranslationsEditor
              key={edit.id ?? "new"}
              value={edit.i18n}
              onChange={(v) => setEdit({ ...edit, i18n: v })}
              fields={[
                { key: "title", label: bt.titleLabel, base: edit.title },
                { key: "subtitle", label: bt.subtitleLabel, base: edit.subtitle },
              ]}
            />
            <Field label={bt.link}>
              <Select
                value={linkKind}
                onChange={(v) =>
                  setEdit({
                    ...edit,
                    link: v === "category" ? `category:${cats?.categories[0]?.id ?? 0}` : v === "product" ? `product:${products[0]?.id ?? 0}` : v === "url" ? "https://" : null,
                  })
                }
                options={[
                  { value: "", label: bt.linkNone },
                  { value: "category", label: bt.linkCategory },
                  { value: "product", label: bt.linkProduct },
                  { value: "url", label: bt.linkUrl },
                ]}
              />
            </Field>
            {linkKind === "category" && (
              <Select
                value={edit.link?.slice(9) ?? ""}
                onChange={(v) => setEdit({ ...edit, link: `category:${v}` })}
                options={(cats?.categories ?? []).map((c) => ({ value: String(c.id), label: cat(c) }))}
              />
            )}
            {linkKind === "product" && (
              <Select
                value={edit.link?.slice(8) ?? ""}
                onChange={(v) => setEdit({ ...edit, link: `product:${v}` })}
                options={products.map((p) => ({
                  value: String(p.id),
                  label: `${productTitle(p)}${p.colorName ? `, ${color(p.colorName)}` : ""}`,
                }))}
              />
            )}
            {linkKind === "url" && (
              <Input value={edit.link ?? ""} onChange={(e) => setEdit({ ...edit, link: e.target.value })} placeholder="https://..." />
            )}
            <label className="flex h-14 items-center justify-between rounded-2xl bg-bg2 px-4">
              <span className="text-[15px] font-medium">{bt.visible}</span>
              <Switch checked={edit.isActive} onChange={(v) => setEdit({ ...edit, isActive: v })} />
            </label>
          </div>
        )}
      </Sheet>
    </main>
  );
}
