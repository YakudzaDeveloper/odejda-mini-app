"use client";

import useSWR from "swr";
import { useEffect, useMemo, useState } from "react";
import { Bot, Check, CircleAlert, CircleCheck, Copy, CreditCard, Plus, RefreshCw, Trash2 } from "lucide-react";
import type { Settings } from "@/lib/types";
import { ACCENT_PRESETS, formatCard } from "@/lib/shared";
import { api, errorMessage, fetcher } from "@/lib/client/api";
import { toast, useCatalog, useSession } from "@/lib/client/store";
import { applyTheme } from "@/lib/client/theme";
import { copyText, haptic, openExternal } from "@/lib/client/tg";
import { MainButton } from "@/components/telegram/MainButton";
import { AdminHeader, ImagePicker } from "@/components/admin/bits";
import { Button } from "@/components/ui/Button";
import { Field, Input, MoneyInput, Select, Textarea } from "@/components/ui/Field";
import { PageSpinner, Switch } from "@/components/ui/misc";

type BotInfo = {
  bot: { username: string; name: string; hasMainWebApp: boolean; configuredAt: string } | null;
  webhook: { ok: boolean; pending: number; lastError: string | null } | null;
  appUrl: string;
};

const BANKS = ["Uzcard", "Humo", "Visa", "Mastercard"];

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-4 space-y-3 px-4">
      <h2 className="text-[17px] font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex h-14 items-center justify-between rounded-2xl bg-bg2 px-4">
      <span className="text-[15px] font-medium">{label}</span>
      <Switch checked={checked} onChange={onChange} />
    </label>
  );
}

export default function SettingsPage() {
  const { data, mutate } = useSWR<{ settings: Settings }>("/api/admin/settings", fetcher, { revalidateOnFocus: false });
  const role = useSession((s) => s.session?.role);
  const [s, setS] = useState<Settings | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data && !s) setS(data.settings);
  }, [data, s]);

  // Saqlanmagan rang tanlovi sahifadan chiqqanda bekor qilinadi
  useEffect(() => () => void applyTheme(useCatalog.getState().catalog?.settings.accent ?? "mono"), []);

  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash && s) setTimeout(() => document.getElementById(hash)?.scrollIntoView({ behavior: "smooth" }), 200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!s]);

  const dirty = useMemo(() => !!s && !!data && JSON.stringify(s) !== JSON.stringify(data.settings), [s, data]);

  if (!s) return <PageSpinner />;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS({ ...s, [k]: v });

  const save = async () => {
    setSaving(true);
    try {
      const res = await api<{ settings: Settings }>("/api/admin/settings", { method: "PUT", body: s });
      await mutate(res, { revalidate: false });
      setS(res.settings);
      haptic.success();
      toast.success("Sozlamalar saqlandi");
      useCatalog.getState().markDirty();
      useCatalog.getState().load({ fresh: true });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="page space-y-8 pb-10">
      <AdminHeader title="Sozlamalar" />

      <Section id="store" title="Doʻkon">
        <Field label="Doʻkon nomi">
          <Input value={s.storeName} onChange={(e) => set("storeName", e.target.value)} />
        </Field>
        <Field label="Qisqa shior">
          <Input value={s.tagline} onChange={(e) => set("tagline", e.target.value)} placeholder="Zamonaviy kiyimlar doʻkoni" />
        </Field>
        <Field label="Logotip" hint="Kvadrat rasm. Bosh sahifada va botning salomlashish xabarida koʻrinadi">
          <ImagePicker value={s.logo} onChange={(v) => set("logo", v)} folder="logo" className="w-32" label="Logo" />
        </Field>
        <Field label="Doʻkon haqida">
          <Textarea rows={3} value={s.about} onChange={(e) => set("about", e.target.value)} placeholder="Qisqacha: nima sotasiz, nimasi bilan alohida..." />
        </Field>
      </Section>

      <Section id="payment" title="Toʻlov (kartaga oʻtkazma)">
        {s.cards.map((c, i) => (
          <div key={i} className="space-y-2.5 rounded-2xl bg-bg2 p-3">
            <div className="flex items-center justify-between px-1">
              <span className="flex items-center gap-2 text-[14px] font-semibold">
                <CreditCard className="size-4" /> {i + 1}-karta
              </span>
              <button type="button" aria-label="Kartani oʻchirish" onClick={() => set("cards", s.cards.filter((_, k) => k !== i))} className="text-danger">
                <Trash2 className="size-[18px]" />
              </button>
            </div>
            <Input
              inputMode="numeric"
              placeholder="8600 1234 5678 9012"
              value={formatCard(c.number)}
              onChange={(e) => {
                const cards = [...s.cards];
                cards[i] = { ...c, number: e.target.value.replace(/\D/g, "").slice(0, 19) };
                set("cards", cards);
              }}
              className="bg-card font-mono tracking-wide"
            />
            <Input
              placeholder="Karta egasi (masalan: ALIYEV ALI)"
              value={c.holder}
              onChange={(e) => {
                const cards = [...s.cards];
                cards[i] = { ...c, holder: e.target.value };
                set("cards", cards);
              }}
              className="bg-card"
            />
            <div className="flex gap-2">
              {BANKS.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => {
                    const cards = [...s.cards];
                    cards[i] = { ...c, bank: b };
                    set("cards", cards);
                  }}
                  className={`h-9 flex-1 rounded-xl text-[13px] font-semibold ${c.bank === b ? "bg-accent text-accent-fg" : "bg-card"}`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>
        ))}
        {s.cards.length < 3 && (
          <Button variant="secondary" block icon={<Plus className="size-[18px]" />} onClick={() => set("cards", [...s.cards, { number: "", holder: "", bank: "Uzcard" }])}>
            Karta qoʻshish
          </Button>
        )}
        <Field label="Toʻlov boʻyicha izoh (ixtiyoriy)">
          <Textarea rows={2} value={s.paymentNote} onChange={(e) => set("paymentNote", e.target.value)} placeholder="Masalan: Izohga buyurtma raqamini yozing" />
        </Field>
        <Field label="Toʻlov muddati" hint="Shu vaqt ichida toʻlanmagan buyurtma avtomatik bekor qilinadi (kuniga bir marta tekshiriladi)">
          <Select
            value={String(s.paymentTimeoutHours)}
            onChange={(v) => set("paymentTimeoutHours", Number(v))}
            options={[
              { value: "12", label: "12 soat" },
              { value: "24", label: "24 soat" },
              { value: "48", label: "2 kun" },
              { value: "72", label: "3 kun" },
              { value: "0", label: "Avtomatik bekor qilinmasin" },
            ]}
          />
        </Field>
      </Section>

      <Section id="delivery" title="Yetkazib berish">
        <Toggle label="Kuryer orqali yetkazish" checked={s.courierEnabled} onChange={(v) => set("courierEnabled", v)} />
        {s.courierEnabled && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Yetkazish narxi">
                <MoneyInput value={s.deliveryFee} onChange={(v) => set("deliveryFee", v ?? 0)} />
              </Field>
              <Field label="Bepul yetkazish (dan)" hint="0 = oʻchiq">
                <MoneyInput value={s.freeDeliveryFrom} onChange={(v) => set("freeDeliveryFrom", v ?? 0)} />
              </Field>
            </div>
            <Field label="Yetkazish haqida izoh">
              <Input value={s.deliveryNote} onChange={(e) => set("deliveryNote", e.target.value)} placeholder="Shahar boʻylab 1–2 kun ichida" />
            </Field>
          </>
        )}
        <Toggle label="Doʻkondan olib ketish" checked={s.pickupEnabled} onChange={(v) => set("pickupEnabled", v)} />
        {s.pickupEnabled && (
          <>
            <Field label="Olib ketish manzili" hint="Boʻsh boʻlsa, doʻkon manzili koʻrsatiladi">
              <Input value={s.pickupAddress} onChange={(e) => set("pickupAddress", e.target.value)} />
            </Field>
            <Field label="Olib ketish izohi">
              <Input value={s.pickupNote} onChange={(e) => set("pickupNote", e.target.value)} placeholder="Masalan: 2-qavat, 15-doʻkon" />
            </Field>
          </>
        )}
        <Field label="Minimal buyurtma summasi" hint="0 = cheklovsiz">
          <MoneyInput value={s.minOrder} onChange={(v) => set("minOrder", v ?? 0)} />
        </Field>
      </Section>

      <Section id="contacts" title="Aloqa">
        <Field label="Telefon">
          <Input type="tel" value={s.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+998 90 123 45 67" />
        </Field>
        <Field label="Telegram (savollar uchun)" hint="Username, masalan: odejda_admin">
          <Input value={s.supportUsername} onChange={(e) => set("supportUsername", e.target.value.replace(/^@/, ""))} placeholder="username" />
        </Field>
        <Field label="Instagram">
          <Input value={s.instagram} onChange={(e) => set("instagram", e.target.value)} placeholder="@odejda.uz" />
        </Field>
        <Field label="Manzil">
          <Input value={s.address} onChange={(e) => set("address", e.target.value)} placeholder="Toshkent, Chilonzor tumani, ..." />
        </Field>
        <Field label="Xarita havolasi" hint="Google yoki Yandex xaritadan «Ulashish» havolasini qoʻying">
          <Input value={s.mapUrl} onChange={(e) => set("mapUrl", e.target.value.trim())} placeholder="https://maps.app.goo.gl/..." />
        </Field>
        <Field label="Ish vaqti">
          <Input value={s.workingHours} onChange={(e) => set("workingHours", e.target.value)} placeholder="Har kuni 10:00 – 21:00" />
        </Field>
      </Section>

      <Section id="design" title="Dizayn">
        <p className="-mt-1 text-[13.5px] text-muted">Tugmalar va urgʻu rangi. Yorugʻ/tungi rejim mijozning Telegram mavzusiga qarab avtomatik oʻzgaradi.</p>
        <div className="grid grid-cols-4 gap-2">
          {ACCENT_PRESETS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => {
                set("accent", a.id);
                applyTheme(a.id);
                haptic.select();
              }}
              className={`flex flex-col items-center gap-1.5 rounded-2xl p-2 ${s.accent === a.id ? "bg-bg2 ring-2 ring-text" : ""}`}
            >
              <span
                className="flex size-10 items-center justify-center rounded-full border border-black/10"
                style={{ background: a.id === "mono" ? "linear-gradient(135deg,#111 50%,#fff 50%)" : a.color }}
              >
                {s.accent === a.id && <Check className="size-5 text-white mix-blend-difference" />}
              </span>
              <span className="text-[11.5px] font-medium">{a.name}</span>
            </button>
          ))}
        </div>
        <label className="flex h-14 items-center justify-between rounded-2xl bg-bg2 px-4">
          <span className="text-[15px] font-medium">Oʻz rangim</span>
          <input
            type="color"
            value={/^#/.test(s.accent) ? s.accent : "#111111"}
            onChange={(e) => {
              set("accent", e.target.value);
              applyTheme(e.target.value);
            }}
            className="size-9 cursor-pointer rounded-full border-0 bg-transparent"
          />
        </label>
      </Section>

      <Section id="sizes" title="Oʻlchamlar jadvali">
        <Textarea rows={6} value={s.sizeGuide} onChange={(e) => set("sizeGuide", e.target.value)} />
        <Field label="«Kam qoldi» ogohlantirishi" hint="Qoldiq shu sondan kam boʻlsa, mijozga «Faqat N ta qoldi» deb koʻrsatiladi">
          <Input inputMode="numeric" value={s.lowStockThreshold} onChange={(e) => set("lowStockThreshold", Math.min(100, Number(e.target.value.replace(/\D/g, "")) || 0))} />
        </Field>
      </Section>

      <BotSection isOwner={role === "owner"} />

      {dirty && <MainButton text="Saqlash" onClick={save} loading={saving} />}
    </main>
  );
}

function BotSection({ isOwner }: { isOwner: boolean }) {
  const { data, mutate, isLoading } = useSWR<BotInfo>("/api/admin/bot", fetcher, { revalidateOnFocus: true });
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState("");
  const [copied, setCopied] = useState(false);

  const resetup = async (newToken?: string) => {
    setBusy(true);
    try {
      const res = await api<{ changed: boolean }>("/api/admin/bot", { body: newToken ? { token: newToken } : {} });
      toast.success(res.changed ? "Yangi bot ulandi" : "Bot qayta sozlandi");
      setToken("");
      mutate();
      useCatalog.getState().load({ fresh: true });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section id="bot" title="Telegram bot">
      {isLoading || !data ? (
        <PageSpinner />
      ) : (
        <>
          <div className="rounded-2xl bg-bg2 p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-xl bg-card">
                <Bot className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-semibold">{data.bot?.name ?? "Bot ulanmagan"}</div>
                {data.bot && (
                  <button type="button" onClick={() => openExternal(`https://t.me/${data.bot!.username}`)} className="text-[13px] text-muted">
                    @{data.bot.username}
                  </button>
                )}
              </div>
              {data.webhook?.ok ? (
                <span className="flex items-center gap-1 text-[13px] font-semibold text-success">
                  <CircleCheck className="size-4" /> Ishlayapti
                </span>
              ) : (
                <span className="flex items-center gap-1 text-[13px] font-semibold text-danger">
                  <CircleAlert className="size-4" /> Xato
                </span>
              )}
            </div>
            {data.webhook?.lastError && (
              <p className="mt-3 rounded-xl bg-card p-3 text-[12.5px] text-danger">Oxirgi xato: {data.webhook.lastError}</p>
            )}
          </div>

          {data.bot && !data.bot.hasMainWebApp && (
            <div className="space-y-2.5 rounded-2xl bg-[color-mix(in_srgb,var(--warning)_12%,transparent)] p-4 text-[14px] leading-snug">
              <b>BotFather'da Mini App'ni yoqing</b> — shunda bot profilida «Open» tugmasi paydo boʻladi va mahsulot havolalari toʻgʻridan-toʻgʻri
              ilovani ochadi:
              <ol className="list-decimal space-y-1 pl-5 text-[13.5px]">
                <li>@BotFather → /mybots → @{data.bot.username}</li>
                <li>Bot Settings → Configure Mini App → Enable Mini App</li>
                <li>Quyidagi manzilni yuboring:</li>
              </ol>
              <div className="flex items-center gap-2 rounded-xl bg-card p-2.5 pl-3">
                <span className="min-w-0 flex-1 truncate font-mono text-[13px]">{data.appUrl}</span>
                <button
                  type="button"
                  onClick={async () => {
                    if (await copyText(data.appUrl)) {
                      setCopied(true);
                      haptic.success();
                      setTimeout(() => setCopied(false), 1500);
                    }
                  }}
                  className="flex h-8 items-center gap-1 rounded-lg bg-bg2 px-2.5 text-[12.5px] font-semibold"
                >
                  {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                  {copied ? "Olindi" : "Nusxa"}
                </button>
              </div>
              <Button size="sm" variant="secondary" onClick={() => openExternal("https://t.me/BotFather")}>
                BotFather'ni ochish
              </Button>
            </div>
          )}

          {isOwner && (
            <>
              <Button block variant="secondary" loading={busy && !token} icon={<RefreshCw className="size-[18px]" />} onClick={() => resetup()}>
                Botni qayta sozlash
              </Button>
              <details className="rounded-2xl bg-bg2 p-4">
                <summary className="cursor-pointer text-[14px] font-semibold">Bot tokenini almashtirish</summary>
                <p className="mt-2 text-[13px] text-muted">
                  Agar BotFather'da tokenni yangilagan boʻlsangiz (/revoke) yoki boshqa botga oʻtmoqchi boʻlsangiz, yangi tokenni kiriting.
                </p>
                <Input className="mt-3 bg-card font-mono text-[14px]" value={token} onChange={(e) => setToken(e.target.value.trim())} placeholder="123456789:AA..." />
                <Button className="mt-2" block loading={busy && !!token} disabled={token.length < 30} onClick={() => resetup(token)}>
                  Yangi tokenni ulash
                </Button>
              </details>
            </>
          )}
        </>
      )}
    </Section>
  );
}
