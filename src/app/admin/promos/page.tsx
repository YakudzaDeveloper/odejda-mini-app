"use client";

import useSWR from "swr";
import { useState } from "react";
import { Plus, TicketPercent } from "lucide-react";
import { formatDate, formatMoney } from "@/lib/shared";
import { api, errorMessage, fetcher } from "@/lib/client/api";
import { toast } from "@/lib/client/store";
import { confirmDialog, haptic } from "@/lib/client/tg";
import { AdminHeader } from "@/components/admin/bits";
import { Button } from "@/components/ui/Button";
import { Field, Input, MoneyInput } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { Badge, EmptyState, Segmented, Skeleton, Switch } from "@/components/ui/misc";

type Promo = {
  id?: number;
  code: string;
  kind: "percent" | "fixed";
  value: number | null;
  minTotal: number | null;
  maxUses: number | null;
  usedCount?: number;
  perUserLimit: number;
  expiresAt: string | null;
  isActive: boolean;
};

const NEW: Promo = { code: "", kind: "percent", value: 10, minTotal: null, maxUses: null, perUserLimit: 1, expiresAt: null, isActive: true };

export default function PromosPage() {
  const { data, mutate } = useSWR<{ promos: Promo[] }>("/api/admin/promos", fetcher);
  const [edit, setEdit] = useState<Promo | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!edit) return;
    setSaving(true);
    try {
      const body = {
        code: edit.code.trim().toUpperCase(),
        kind: edit.kind,
        value: edit.value ?? 0,
        minTotal: edit.minTotal ?? 0,
        maxUses: edit.maxUses || null,
        perUserLimit: edit.perUserLimit,
        expiresAt: edit.expiresAt ? new Date(`${edit.expiresAt.slice(0, 10)}T23:59:59+05:00`).toISOString() : null,
        isActive: edit.isActive,
      };
      if (edit.id) await api(`/api/admin/promos/${edit.id}`, { method: "PUT", body });
      else await api("/api/admin/promos", { body });
      haptic.success();
      toast.success("Promokod saqlandi");
      setEdit(null);
      mutate();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!edit?.id || !(await confirmDialog(`${edit.code} promokodi oʻchirilsinmi?`))) return;
    await api(`/api/admin/promos/${edit.id}`, { method: "DELETE" }).catch((e) => toast.error(errorMessage(e)));
    setEdit(null);
    mutate();
  };

  return (
    <main className="page">
      <AdminHeader
        title="Promokodlar"
        subtitle="Chegirma kodlari (masalan: YANGI10)"
        action={
          <Button icon={<Plus className="size-5" />} onClick={() => setEdit({ ...NEW })}>
            Yangi
          </Button>
        }
      />
      {!data ? (
        <div className="space-y-2 px-4">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : data.promos.length ? (
        <div className="space-y-2 px-4">
          {data.promos.map((p) => {
            const expired = p.expiresAt && new Date(p.expiresAt).getTime() < Date.now();
            const exhausted = p.maxUses != null && (p.usedCount ?? 0) >= p.maxUses;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setEdit({ ...p, expiresAt: p.expiresAt })}
                className="pressable flex w-full items-center gap-3 rounded-2xl bg-bg2 p-4 text-left"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-card">
                  <TicketPercent className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[16px] font-bold tracking-wide">{p.code}</div>
                  <div className="text-[13px] text-muted">
                    {p.kind === "percent" ? `${p.value}%` : formatMoney(p.value ?? 0)} chegirma
                    {p.minTotal ? ` · ${formatMoney(p.minTotal)} dan` : ""}
                  </div>
                  <div className="mt-1 text-[12px] text-faint">
                    Ishlatilgan: {p.usedCount ?? 0}
                    {p.maxUses ? ` / ${p.maxUses}` : ""}
                    {p.expiresAt ? ` · ${formatDate(p.expiresAt)} gacha` : ""}
                  </div>
                </div>
                {!p.isActive ? <Badge>Oʻchiq</Badge> : expired ? <Badge tone="danger">Muddati oʻtgan</Badge> : exhausted ? <Badge tone="warning">Tugagan</Badge> : <Badge tone="success">Faol</Badge>}
              </button>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<TicketPercent className="size-9" strokeWidth={1.5} />}
          title="Promokodlar yoʻq"
          text="Promokod yarating va uni Instagram yoki kanalingizda ulashing — mijozlar savatda kiritib chegirma oladi."
          action={<Button onClick={() => setEdit({ ...NEW })}>Promokod yaratish</Button>}
        />
      )}

      <Sheet
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.id ? "Promokodni tahrirlash" : "Yangi promokod"}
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
            <Field label="Kod" hint="Lotin harflari va raqamlar, masalan: YANGI10, BLACKFRIDAY">
              <Input
                value={edit.code}
                onChange={(e) => setEdit({ ...edit, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "") })}
                placeholder="YANGI10"
                className="font-mono uppercase"
              />
            </Field>
            <Segmented
              value={edit.kind}
              onChange={(v) => setEdit({ ...edit, kind: v })}
              options={[
                { value: "percent", label: "Foizda (%)" },
                { value: "fixed", label: "Summada (soʻm)" },
              ]}
            />
            <Field label={edit.kind === "percent" ? "Chegirma foizi" : "Chegirma summasi"}>
              {edit.kind === "percent" ? (
                <div className="relative">
                  <Input
                    inputMode="numeric"
                    value={edit.value ?? ""}
                    onChange={(e) => setEdit({ ...edit, value: Math.min(100, Number(e.target.value.replace(/\D/g, "")) || 0) || null })}
                    className="pr-10"
                  />
                  <span className="absolute top-1/2 right-4 -translate-y-1/2 text-faint">%</span>
                </div>
              ) : (
                <MoneyInput value={edit.value} onChange={(v) => setEdit({ ...edit, value: v })} />
              )}
            </Field>
            <Field label="Minimal xarid summasi" hint="Boʻsh qoldirsangiz — istalgan summaga amal qiladi">
              <MoneyInput value={edit.minTotal} onChange={(v) => setEdit({ ...edit, minTotal: v })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Umumiy limit" hint="Boʻsh = cheksiz">
                <Input
                  inputMode="numeric"
                  value={edit.maxUses ?? ""}
                  onChange={(e) => setEdit({ ...edit, maxUses: Number(e.target.value.replace(/\D/g, "")) || null })}
                  placeholder="∞"
                />
              </Field>
              <Field label="Har bir mijozga" hint="0 = cheksiz">
                <Input
                  inputMode="numeric"
                  value={edit.perUserLimit}
                  onChange={(e) => setEdit({ ...edit, perUserLimit: Math.min(100, Number(e.target.value.replace(/\D/g, "")) || 0) })}
                />
              </Field>
            </div>
            <Field label="Amal qilish muddati" hint="Boʻsh = muddatsiz">
              <Input
                type="date"
                value={edit.expiresAt ? edit.expiresAt.slice(0, 10) : ""}
                onChange={(e) => setEdit({ ...edit, expiresAt: e.target.value || null })}
              />
            </Field>
            <label className="flex h-14 items-center justify-between rounded-2xl bg-bg2 px-4">
              <span className="text-[15px] font-medium">Faol</span>
              <Switch checked={edit.isActive} onChange={(v) => setEdit({ ...edit, isActive: v })} />
            </label>
          </div>
        )}
      </Sheet>
    </main>
  );
}
