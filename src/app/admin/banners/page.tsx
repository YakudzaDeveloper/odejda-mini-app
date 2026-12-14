"use client";

import useSWR from "swr";
import { useState } from "react";
import { ArrowDown, ArrowUp, Image as ImageIcon, Plus } from "lucide-react";
import type { ImageAsset } from "@/lib/types";
import { api, errorMessage, fetcher } from "@/lib/client/api";
import { toast, useCatalog } from "@/lib/client/store";
import { confirmDialog, haptic } from "@/lib/client/tg";
import { AdminHeader, ImagePicker } from "@/components/admin/bits";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { Img } from "@/components/ui/Img";
import { Sheet } from "@/components/ui/Sheet";
import { Badge, EmptyState, Skeleton, Switch } from "@/components/ui/misc";

type B = { id?: number; image: ImageAsset | null; title: string; subtitle: string; link: string | null; isActive: boolean; isDemo?: boolean };

export default function BannersPage() {
  const { data, mutate } = useSWR<{ banners: (B & { id: number; image: ImageAsset })[] }>("/api/admin/banners", fetcher);
  const { data: cats } = useSWR<{ categories: { id: number; name: string }[] }>("/api/admin/categories", fetcher);
  const products = useCatalog((s) => s.catalog?.products ?? []);
  const [edit, setEdit] = useState<B | null>(null);
  const [saving, setSaving] = useState(false);
  const list = data?.banners ?? [];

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
      toast.error("Banner rasmini yuklang");
      return;
    }
    setSaving(true);
    try {
      const body = { image: edit.image, title: edit.title, subtitle: edit.subtitle, link: edit.link || null, isActive: edit.isActive };
      if (edit.id) await api(`/api/admin/banners/${edit.id}`, { method: "PUT", body });
      else await api("/api/admin/banners", { body });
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
    if (!edit?.id || !(await confirmDialog("Banner oʻchirilsinmi?"))) return;
    await api(`/api/admin/banners/${edit.id}`, { method: "DELETE" }).catch((e) => toast.error(errorMessage(e)));
    setEdit(null);
    refresh();
  };

  const linkKind = edit?.link?.startsWith("category:") ? "category" : edit?.link?.startsWith("product:") ? "product" : edit?.link ? "url" : "";

  return (
    <main className="page">
      <AdminHeader
        title="Bannerlar"
        subtitle="Bosh sahifadagi reklama slaydlari"
        action={
          <Button icon={<Plus className="size-5" />} onClick={() => setEdit({ image: null, title: "", subtitle: "", link: null, isActive: true })}>
            Qoʻshish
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
                {!b.isActive && <Badge>Yashirin</Badge>}
                {b.isDemo && <Badge tone="warning">Namuna</Badge>}
                <div className="ml-auto flex gap-1">
                  <button type="button" aria-label="Yuqoriga" disabled={i === 0} onClick={() => move(i, -1)} className="flex size-9 items-center justify-center rounded-full bg-card disabled:opacity-30">
                    <ArrowUp className="size-4" />
                  </button>
                  <button type="button" aria-label="Pastga" disabled={i === list.length - 1} onClick={() => move(i, 1)} className="flex size-9 items-center justify-center rounded-full bg-card disabled:opacity-30">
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
          title="Bannerlar yoʻq"
          text="Aksiya va yangi kolleksiyalarni bosh sahifada katta rasm bilan koʻrsating."
          action={<Button onClick={() => setEdit({ image: null, title: "", subtitle: "", link: null, isActive: true })}>Banner qoʻshish</Button>}
        />
      )}

      <Sheet
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.id ? "Bannerni tahrirlash" : "Yangi banner"}
        full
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
            <Field label="Rasm" hint="Tavsiya: gorizontal rasm, 2:1 nisbatda (masalan 1200×600)">
              <ImagePicker value={edit.image} onChange={(v) => setEdit({ ...edit, image: v })} aspect="2/1" folder="banners" label="Banner rasmini yuklash" />
            </Field>
            <Field label="Sarlavha (ixtiyoriy)">
              <Input value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} placeholder="Masalan: Qishki kolleksiya" />
            </Field>
            <Field label="Qoʻshimcha matn (ixtiyoriy)">
              <Input value={edit.subtitle} onChange={(e) => setEdit({ ...edit, subtitle: e.target.value })} placeholder="Masalan: 30% gacha chegirma" />
            </Field>
            <Field label="Bosilganda ochilsin">
              <Select
                value={linkKind}
                onChange={(v) =>
                  setEdit({
                    ...edit,
                    link: v === "category" ? `category:${cats?.categories[0]?.id ?? 0}` : v === "product" ? `product:${products[0]?.id ?? 0}` : v === "url" ? "https://" : null,
                  })
                }
                options={[
                  { value: "", label: "Hech narsa" },
                  { value: "category", label: "Kategoriya" },
                  { value: "product", label: "Mahsulot" },
                  { value: "url", label: "Havola (sayt, Instagram)" },
                ]}
              />
            </Field>
            {linkKind === "category" && (
              <Select
                value={edit.link?.slice(9) ?? ""}
                onChange={(v) => setEdit({ ...edit, link: `category:${v}` })}
                options={(cats?.categories ?? []).map((c) => ({ value: String(c.id), label: c.name }))}
              />
            )}
            {linkKind === "product" && (
              <Select
                value={edit.link?.slice(8) ?? ""}
                onChange={(v) => setEdit({ ...edit, link: `product:${v}` })}
                options={products.map((p) => ({ value: String(p.id), label: `${p.title}${p.colorName ? `, ${p.colorName}` : ""}` }))}
              />
            )}
            {linkKind === "url" && (
              <Input value={edit.link ?? ""} onChange={(e) => setEdit({ ...edit, link: e.target.value })} placeholder="https://..." />
            )}
            <label className="flex h-14 items-center justify-between rounded-2xl bg-bg2 px-4">
              <span className="text-[15px] font-medium">Koʻrsatilsin</span>
              <Switch checked={edit.isActive} onChange={(v) => setEdit({ ...edit, isActive: v })} />
            </label>
          </div>
        )}
      </Sheet>
    </main>
  );
}
