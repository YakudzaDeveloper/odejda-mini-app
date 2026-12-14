"use client";

import useSWR from "swr";
import { useState } from "react";
import { ArrowDown, ArrowUp, FolderOpen, Plus } from "lucide-react";
import type { ImageAsset } from "@/lib/types";
import { api, errorMessage, fetcher } from "@/lib/client/api";
import { toast, useCatalog } from "@/lib/client/store";
import { confirmDialog, haptic } from "@/lib/client/tg";
import { AdminHeader, ImagePicker } from "@/components/admin/bits";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Img } from "@/components/ui/Img";
import { Sheet } from "@/components/ui/Sheet";
import { Badge, EmptyState, Skeleton, Switch } from "@/components/ui/misc";

type Cat = { id: number; name: string; image: ImageAsset | null; isActive: boolean; isDemo: boolean; products: number };

export default function CategoriesPage() {
  const { data, mutate } = useSWR<{ categories: Cat[] }>("/api/admin/categories", fetcher);
  const [edit, setEdit] = useState<Partial<Cat> | null>(null);
  const [saving, setSaving] = useState(false);
  const list = data?.categories ?? [];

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
      toast.error("Kategoriya nomini kiriting");
      return;
    }
    setSaving(true);
    try {
      const body = { name: edit.name.trim(), image: edit.image ?? null, isActive: edit.isActive ?? true };
      if (edit.id) await api(`/api/admin/categories/${edit.id}`, { method: "PUT", body });
      else await api("/api/admin/categories", { body });
      haptic.success();
      toast.success("Saqlandi");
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
    if (!(await confirmDialog(`«${edit.name}» kategoriyasi oʻchirilsinmi? Undagi mahsulotlar «Kategoriyasiz» boʻlib qoladi.`))) return;
    try {
      await api(`/api/admin/categories/${edit.id}`, { method: "DELETE" });
      toast.show("Kategoriya oʻchirildi");
      setEdit(null);
      refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <main className="page">
      <AdminHeader
        title="Kategoriyalar"
        subtitle="Mahsulotlarni guruhlash (masalan: Koʻylaklar, Shimlar)"
        action={
          <Button icon={<Plus className="size-5" />} onClick={() => setEdit({ name: "", image: null, isActive: true })}>
            Qoʻshish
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
                    {c.products} ta mahsulot
                    {!c.isActive && <Badge>Yashirin</Badge>}
                    {c.isDemo && <Badge tone="warning">Namuna</Badge>}
                  </div>
                </div>
              </button>
              <div className="flex shrink-0 gap-1">
                <button type="button" aria-label="Yuqoriga" disabled={i === 0} onClick={() => move(i, -1)} className="flex size-9 items-center justify-center rounded-full bg-card disabled:opacity-30">
                  <ArrowUp className="size-4" />
                </button>
                <button type="button" aria-label="Pastga" disabled={i === list.length - 1} onClick={() => move(i, 1)} className="flex size-9 items-center justify-center rounded-full bg-card disabled:opacity-30">
                  <ArrowDown className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={<FolderOpen className="size-9" strokeWidth={1.5} />}
          title="Kategoriyalar yoʻq"
          text="Kategoriyalar mijozlarga kerakli mahsulotni tez topishga yordam beradi."
          action={<Button onClick={() => setEdit({ name: "", image: null, isActive: true })}>Kategoriya qoʻshish</Button>}
        />
      )}

      <Sheet
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.id ? "Kategoriyani tahrirlash" : "Yangi kategoriya"}
        footer={
          <div className="flex gap-2">
            {edit?.id && (
              <Button variant="danger" onClick={remove}>
                Oʻchirish
              </Button>
            )}
            <Button className="flex-1" size="lg" loading={saving} onClick={save}>
              Saqlash
            </Button>
          </div>
        }
      >
        {edit && (
          <div className="space-y-4">
            <Field label="Nomi">
              <Input value={edit.name ?? ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="Masalan: Koʻylaklar" />
            </Field>
            <Field label="Rasm (ixtiyoriy)" hint="Rasm boʻlmasa, kategoriyadagi birinchi mahsulot rasmi ishlatiladi">
              <ImagePicker value={edit.image ?? null} onChange={(v) => setEdit({ ...edit, image: v })} folder="categories" className="w-40" />
            </Field>
            <label className="flex h-14 items-center justify-between rounded-2xl bg-bg2 px-4">
              <span className="text-[15px] font-medium">Doʻkonda koʻrinadi</span>
              <Switch checked={edit.isActive ?? true} onChange={(v) => setEdit({ ...edit, isActive: v })} />
            </label>
          </div>
        )}
      </Sheet>
    </main>
  );
}
