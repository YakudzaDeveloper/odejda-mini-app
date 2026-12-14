"use client";

import useSWR from "swr";
import { useEffect, useRef, useState } from "react";
import { Megaphone, Send, Square } from "lucide-react";
import type { ImageAsset } from "@/lib/types";
import { formatDateTime } from "@/lib/shared";
import { api, errorMessage, fetcher } from "@/lib/client/api";
import { toast } from "@/lib/client/store";
import { confirmDialog, haptic } from "@/lib/client/tg";
import { AdminHeader, ImagePicker } from "@/components/admin/bits";
import { Button } from "@/components/ui/Button";
import { Field, Textarea } from "@/components/ui/Field";
import { Badge, Switch } from "@/components/ui/misc";

type Broadcast = {
  id: number;
  text: string;
  image: ImageAsset | null;
  status: "sending" | "done" | "stopped";
  total: number;
  sent: number;
  failed: number;
  createdAt: string;
};

export default function BroadcastPage() {
  const { data, mutate } = useSWR<{ broadcasts: Broadcast[]; recipients: number }>("/api/admin/broadcasts", fetcher);
  const [text, setText] = useState("");
  const [image, setImage] = useState<ImageAsset | null>(null);
  const [withButton, setWithButton] = useState(true);
  const [busy, setBusy] = useState<"test" | "send" | null>(null);
  const [running, setRunning] = useState<Broadcast | null>(null);
  const stopRef = useRef(false);

  const runLoop = async (b: Broadcast) => {
    stopRef.current = false;
    let cur = b;
    setRunning(cur);
    while (cur.status === "sending" && !stopRef.current) {
      try {
        const res = await api<{ broadcast: Broadcast }>(`/api/admin/broadcasts/${cur.id}/step`, { method: "POST", body: {} });
        cur = res.broadcast;
        setRunning(cur);
      } catch (err) {
        toast.error(errorMessage(err));
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
    if (cur.status === "done") {
      haptic.success();
      toast.success(`Xabar ${cur.sent} ta mijozga yuborildi`);
    }
    mutate();
  };

  // Tugallanmagan yuborish bo'lsa — davom ettirish taklifi
  const unfinished = data?.broadcasts.find((b) => b.status === "sending");
  useEffect(() => () => {
    stopRef.current = true;
  }, []);

  const payload = () => ({ text: text.trim(), image, withButton });

  return (
    <main className="page">
      <AdminHeader title="Xabar yuborish" subtitle={data ? `Qabul qiluvchilar: ${data.recipients} ta mijoz` : undefined} />

      {running ? (
        <section className="mx-4 rounded-2xl bg-bg2 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-bold">{running.status === "sending" ? "Yuborilmoqda..." : "Yakunlandi"}</h2>
            <span className="text-[14px] font-semibold tabular">
              {running.sent + running.failed} / {running.total}
            </span>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-success transition-all"
              style={{ width: `${running.total ? ((running.sent + running.failed) / running.total) * 100 : 100}%` }}
            />
          </div>
          <div className="mt-2 text-[13px] text-muted">
            Yetkazildi: {running.sent} · Yetkazilmadi: {running.failed}
          </div>
          {running.status === "sending" ? (
            <>
              <p className="mt-3 text-[13px] text-warning">Yuborish tugaguncha ilovani yopmang.</p>
              <Button
                variant="secondary"
                className="mt-3"
                icon={<Square className="size-4" />}
                onClick={async () => {
                  stopRef.current = true;
                  await api(`/api/admin/broadcasts/${running.id}/step?stop=1`, { method: "POST", body: {} }).catch(() => {});
                  setRunning({ ...running, status: "stopped" });
                  mutate();
                }}
              >
                Toʻxtatish
              </Button>
            </>
          ) : (
            <Button className="mt-4" variant="secondary" onClick={() => setRunning(null)}>
              Yangi xabar
            </Button>
          )}
        </section>
      ) : (
        <section className="space-y-4 px-4">
          {unfinished && (
            <div className="rounded-2xl bg-[color-mix(in_srgb,var(--warning)_12%,transparent)] p-4 text-[14px]">
              Oldingi xabar oxirigacha yuborilmagan ({unfinished.sent}/{unfinished.total}).
              <Button size="sm" className="mt-2" onClick={() => runLoop(unfinished)}>
                Davom ettirish
              </Button>
            </div>
          )}
          <Field label="Xabar matni" hint={`${text.length} / ${image ? 1024 : 4000}`}>
            <Textarea
              rows={6}
              value={text}
              maxLength={image ? 1024 : 4000}
              onChange={(e) => setText(e.target.value)}
              placeholder={"Masalan:\n🔥 Qishki kolleksiya keldi!\nBarcha kurtkalarga 20% chegirma — faqat shu hafta."}
            />
          </Field>
          <Field label="Rasm (ixtiyoriy)">
            <ImagePicker value={image} onChange={setImage} aspect="16/9" folder="broadcasts" label="Rasm qoʻshish" />
          </Field>
          <label className="flex h-14 items-center justify-between rounded-2xl bg-bg2 px-4">
            <span className="text-[15px] font-medium">«Doʻkonni ochish» tugmasi</span>
            <Switch checked={withButton} onChange={setWithButton} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              size="lg"
              loading={busy === "test"}
              disabled={!text.trim()}
              onClick={async () => {
                setBusy("test");
                try {
                  await api("/api/admin/broadcasts/test", { body: payload() });
                  toast.success("Sinov xabari sizga yuborildi — Telegram'ni tekshiring");
                } catch (err) {
                  toast.error(errorMessage(err));
                } finally {
                  setBusy(null);
                }
              }}
            >
              Oʻzimga sinash
            </Button>
            <Button
              size="lg"
              icon={<Send className="size-[18px]" />}
              loading={busy === "send"}
              disabled={!text.trim() || !data?.recipients}
              onClick={async () => {
                if (!(await confirmDialog(`Xabar ${data?.recipients ?? 0} ta mijozga yuborilsinmi?`))) return;
                setBusy("send");
                try {
                  const res = await api<{ broadcast: Broadcast }>("/api/admin/broadcasts", { body: payload() });
                  setText("");
                  setImage(null);
                  runLoop(res.broadcast);
                } catch (err) {
                  toast.error(errorMessage(err));
                } finally {
                  setBusy(null);
                }
              }}
            >
              Yuborish
            </Button>
          </div>
          <p className="text-[12.5px] leading-snug text-faint">
            Xabar botni ishga tushirgan va uni bloklamagan barcha mijozlarga boradi. Juda tez-tez yubormang — mijozlar botni bloklashi mumkin.
          </p>
        </section>
      )}

      {!!data?.broadcasts.length && (
        <section className="mt-8 px-4">
          <h2 className="mb-3 text-[17px] font-bold">Tarix</h2>
          <div className="space-y-2">
            {data.broadcasts.map((b) => (
              <div key={b.id} className="rounded-2xl bg-bg2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] text-muted">{formatDateTime(b.createdAt)}</span>
                  <Badge tone={b.status === "done" ? "success" : b.status === "sending" ? "warning" : "neutral"}>
                    {b.status === "done" ? "Yuborildi" : b.status === "sending" ? "Tugallanmagan" : "Toʻxtatilgan"}
                  </Badge>
                </div>
                <p className="mt-1.5 line-clamp-3 text-[14px] whitespace-pre-line">{b.text}</p>
                <div className="mt-1.5 text-[12.5px] text-faint">
                  <Megaphone className="mr-1 inline size-3.5" />
                  {b.sent} ta yetkazildi{b.failed ? ` · ${b.failed} ta yetkazilmadi` : ""}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
