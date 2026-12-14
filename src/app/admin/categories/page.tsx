"use client";

import useSWR from "swr";
import { useState } from "react";
import { ArrowDown, ArrowUp, FolderOpen, Plus } from "lucide-react";
import type { ImageAsset } from "@/lib/types";
import { api, errorMessage, fetcher } from "@/lib/client/api";
import { toast, useCatalog } from "@/lib/client/store";
import { confirmDialog, haptic } from "@/lib/client/tg";
import { AdminHeader, type I18nValue, ImagePicker, TranslationsEditor } from "@/components/admin/bits";
import { useT } from "@/lib/client/lang";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Img } from "@/components/ui/Img";
import { Sheet } from "@/components/ui/Sheet";
import { Badge, EmptyState, Skeleton, Switch } from "@/components/ui/misc";

type Cat = {
  id: number;
  name: string;
  image: ImageAsset | null;
  isActive: boolean;
  isDemo: boolean;
  products: number;
  i18n?: I18nValue<"name"> | null;
};

export default function CategoriesPage() {
  const { data, mutate } = useSWR<{ categories: Cat[] }>("/api/admin/categories", fetcher);
  const [edit, setEdit] = useState<Partial<Cat> | null>(null);
  const [saving, setSaving] = useState(false);
  const list = data?.categories ?? [];
  const { t } = useT();
  const ct = t.admin.categories;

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
    mutate({ categories: next }, { revalidate: false });
    try {
      await api("/api/admin/reorder", { body: { table: "categories", ids: next.map((c) => c.id) } });
      useCatalog.getState().load({ fresh: true });
    } catch (err) {
      toast.error(errorMessage(err));
      mutate();
    }
  };

  const save = async () => {
    if (!edit?.name?.trim()) {
      toast.error(ct.errName);
      return;
    }
    setSaving(true);
    try {
      const body = { name: edit.name.trim(), image: edit.image ?? null, isActive: edit.isActive ?? true, i18n: edit.i18n ?? {} };
      if (edit.id) await api(`/api/admin/categories/${edit.id}`, { method: "PUT", body });
      else await api("/api/admin/categories", { body });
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
    if (!edit?.id) return;
    if (!(await confirmDialog(ct.deleteConfirm(edit.name ?? "")))) return;
    try {
      await api(`/api/admin/categories/${edit.id}`, { method: "DELETE" });
      toast.show(ct.deleted);
      setEdit(null);
      refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <main className="page">
      <AdminHeader
        title={ct.title}
        subtitle={ct.subtitle}
        action={
          <Button icon={<Plus className="size-5" />} onClick={() => setEdit({ name: "", image: null, isActive: true })}>
            {t.common.add}
          </Button>
        }
      />
      {!data ? (
        <div className="space-y-2 px-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-[72px]" />
          ))}
        </div>
      ) : list.length ? (
        <ul className="mx-4 overflow-hidden rounded-2xl bg-bg2">
          {list.map((c, i) => (
            <li key={c.id} className="flex items-center gap-3 border-b border-line px-3 py-2.5 last:border-b-0">
              <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setEdit(c)}>
                <div className="w-12 shrink-0">
                  <Img image={c.image} thumb aspect="1/1" rounded="rounded-xl" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-[15px] font-semibold">{c.name}</div>
                  <div className="flex items-center gap-1.5 text-[12.5px] text-muted">
                    {ct.products(c.products)}
                    {!c.isActive && <Badge>{t.common.hidden}</Badge>}
                    {c.isDemo && <Badge tone="warning">{t.common.demo}</Badge>}
                  </div>
                </div>
              </button>
              <div className="flex shrink-0 gap-1">
                <button type="button" aria-label={t.common.up} disabled={i === 0} onClick={() => move(i, -1)} className="flex size-9 items-center justify-center rounded-full bg-card disabled:opacity-30">
                  <ArrowUp className="size-4" />
                </button>
                <button type="button" aria-label={t.common.down} disabled={i === list.length - 1} onClick={() => move(i, 1)} className="flex size-9 items-center justify-center rounded-full bg-card disabled:opacity-30">
                  <ArrowDown className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={<FolderOpen className="size-9" strokeWidth={1.5} />}
          title={ct.emptyTitle}
          text={ct.emptyText}
          action={<Button onClick={() => setEdit({ name: "", image: null, isActive: true })}>{ct.addCategory}</Button>}
        />
      )}

      <Sheet
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.id ? ct.editTitle : ct.newTitle}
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
            <Field label={ct.name}>
              <Input value={edit.name ?? ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder={ct.namePh} />
            </Field>
            <TranslationsEditor
              key={edit.id ?? "new"}
              value={edit.i18n ?? undefined}
              onChange={(v) => setEdit({ ...edit, i18n: v })}
              fields={[{ key: "name", label: ct.name, base: edit.name }]}
            />
            <Field label={ct.image} hint={ct.imageHint}>
              <ImagePicker value={edit.image ?? null} onChange={(v) => setEdit({ ...edit, image: v })} folder="categories" className="w-40" />
            </Field>
            <label className="flex h-14 items-center justify-between rounded-2xl bg-bg2 px-4">
              <span className="text-[15px] font-medium">{ct.visible}</span>
              <Switch checked={edit.isActive ?? true} onChange={(v) => setEdit({ ...edit, isActive: v })} />
            </label>
          </div>
        )}
      </Sheet>
    </main>
  );
}
