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
import { AdminHeader, ImagePicker, TranslationsEditor } from "@/components/admin/bits";
import { useT } from "@/lib/client/lang";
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
  const { t } = useT();
  const st = t.admin.settings;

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
      toast.success(st.saved);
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
      <AdminHeader title={st.title} />

      <Section id="store" title={st.store}>
        <Field label={st.storeName}>
          <Input value={s.storeName} onChange={(e) => set("storeName", e.target.value)} />
        </Field>
        <Field label={st.tagline}>
          <Input value={s.tagline} onChange={(e) => set("tagline", e.target.value)} placeholder={t.defaults.tagline} />
        </Field>
        <Field label={st.logo} hint={st.logoHint}>
          <ImagePicker value={s.logo} onChange={(v) => set("logo", v)} folder="logo" className="w-32" label="Logo" />
        </Field>
        <Field label={st.about}>
          <Textarea rows={3} value={s.about} onChange={(e) => set("about", e.target.value)} placeholder={st.aboutPh} />
        </Field>
      </Section>

      <Section id="payment" title={st.payment}>
        {s.cards.map((c, i) => (
          <div key={i} className="space-y-2.5 rounded-2xl bg-bg2 p-3">
            <div className="flex items-center justify-between px-1">
              <span className="flex items-center gap-2 text-[14px] font-semibold">
                <CreditCard className="size-4" /> {st.cardN(i + 1)}
              </span>
              <button type="button" aria-label={st.deleteCard} onClick={() => set("cards", s.cards.filter((_, k) => k !== i))} className="text-danger">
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
              placeholder={st.holderPh}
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
            {st.addCard}
          </Button>
        )}
        <Field label={st.paymentNote}>
          <Textarea rows={2} value={s.paymentNote} onChange={(e) => set("paymentNote", e.target.value)} placeholder={st.paymentNotePh} />
        </Field>
        <Field label={st.timeout} hint={st.timeoutHint}>
          <Select
            value={String(s.paymentTimeoutHours)}
            onChange={(v) => set("paymentTimeoutHours", Number(v))}
            options={["12", "24", "48", "72", "0"].map((v) => ({ value: v, label: st.timeoutOptions[v] }))}
          />
        </Field>
      </Section>

      <Section id="delivery" title={st.delivery}>
        <Toggle label={st.courier} checked={s.courierEnabled} onChange={(v) => set("courierEnabled", v)} />
        {s.courierEnabled && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label={st.fee}>
                <MoneyInput value={s.deliveryFee} onChange={(v) => set("deliveryFee", v ?? 0)} />
              </Field>
              <Field label={st.freeFrom} hint={st.freeFromHint}>
                <MoneyInput value={s.freeDeliveryFrom} onChange={(v) => set("freeDeliveryFrom", v ?? 0)} />
              </Field>
            </div>
            <Field label={st.deliveryNote}>
              <Input value={s.deliveryNote} onChange={(e) => set("deliveryNote", e.target.value)} placeholder={t.defaults.deliveryNote} />
            </Field>
          </>
        )}
        <Toggle label={st.pickup} checked={s.pickupEnabled} onChange={(v) => set("pickupEnabled", v)} />
        {s.pickupEnabled && (
          <>
            <Field label={st.pickupAddress} hint={st.pickupAddressHint}>
              <Input value={s.pickupAddress} onChange={(e) => set("pickupAddress", e.target.value)} />
            </Field>
            <Field label={st.pickupNote}>
              <Input value={s.pickupNote} onChange={(e) => set("pickupNote", e.target.value)} placeholder={st.pickupNotePh} />
            </Field>
          </>
        )}
        <Field label={st.minOrder} hint={st.minOrderHint}>
          <MoneyInput value={s.minOrder} onChange={(v) => set("minOrder", v ?? 0)} />
        </Field>
      </Section>

      <Section id="contacts" title={st.contacts}>
        <Field label={st.phone}>
          <Input type="tel" value={s.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+998 90 123 45 67" />
        </Field>
        <Field label={st.telegram} hint={st.telegramHint}>
          <Input value={s.supportUsername} onChange={(e) => set("supportUsername", e.target.value.replace(/^@/, ""))} placeholder="username" />
        </Field>
        <Field label={st.instagram}>
          <Input value={s.instagram} onChange={(e) => set("instagram", e.target.value)} placeholder="@odejda.uz" />
        </Field>
        <Field label={st.address}>
          <Input value={s.address} onChange={(e) => set("address", e.target.value)} placeholder={st.addressPh} />
        </Field>
        <Field label={st.mapLink} hint={st.mapHint}>
          <Input value={s.mapUrl} onChange={(e) => set("mapUrl", e.target.value.trim())} placeholder="https://maps.app.goo.gl/..." />
        </Field>
        <Field label={st.hours}>
          <Input value={s.workingHours} onChange={(e) => set("workingHours", e.target.value)} placeholder={st.hoursPh} />
        </Field>
      </Section>

      <Section id="design" title={st.design}>
        <p className="-mt-1 text-[13.5px] text-muted">{st.designHint}</p>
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
              <span className="text-[11.5px] font-medium">{st.accents[a.id] ?? a.name}</span>
            </button>
          ))}
        </div>
        <label className="flex h-14 items-center justify-between rounded-2xl bg-bg2 px-4">
          <span className="text-[15px] font-medium">{st.ownColor}</span>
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

      <Section id="sizes" title={st.sizes}>
        <Textarea rows={6} value={s.sizeGuide} onChange={(e) => set("sizeGuide", e.target.value)} />
        <Field label={st.lowStock} hint={st.lowStockHint}>
          <Input inputMode="numeric" value={s.lowStockThreshold} onChange={(e) => set("lowStockThreshold", Math.min(100, Number(e.target.value.replace(/\D/g, "")) || 0))} />
        </Field>
      </Section>

      <div id="translations" className="scroll-mt-4 px-4">
        <TranslationsEditor
          title={st.translations}
          hint={st.translationsHint}
          value={s.i18n}
          onChange={(v) => set("i18n", v)}
          fields={[
            { key: "tagline", label: st.tagline, base: s.tagline || t.defaults.tagline },
            { key: "about", label: st.about, base: s.about, multiline: true },
            { key: "deliveryNote", label: st.deliveryNote, base: s.deliveryNote },
            { key: "pickupNote", label: st.pickupNote, base: s.pickupNote },
            { key: "paymentNote", label: st.paymentNote, base: s.paymentNote, multiline: true },
            { key: "address", label: st.address, base: s.address },
            { key: "workingHours", label: st.hours, base: s.workingHours },
            { key: "sizeGuide", label: st.sizes, base: s.sizeGuide, multiline: true },
          ]}
        />
      </div>

      <BotSection isOwner={role === "owner"} />

      {dirty && <MainButton text={t.common.save} onClick={save} loading={saving} />}
    </main>
  );
}

function BotSection({ isOwner }: { isOwner: boolean }) {
  const { data, mutate, isLoading } = useSWR<BotInfo>("/api/admin/bot", fetcher, { revalidateOnFocus: true });
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState("");
  const [copied, setCopied] = useState(false);
  const { t } = useT();
  const b = t.admin.settings.bot;

  const resetup = async (newToken?: string) => {
    setBusy(true);
    try {
      const res = await api<{ changed: boolean }>("/api/admin/bot", { body: newToken ? { token: newToken } : {} });
      toast.success(res.changed ? b.newConnected : b.reconfigured);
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
    <Section id="bot" title={b.title}>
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
                <div className="truncate text-[15px] font-semibold">{data.bot?.name ?? b.notConnected}</div>
                {data.bot && (
                  <button type="button" onClick={() => openExternal(`https://t.me/${data.bot!.username}`)} className="text-[13px] text-muted">
                    @{data.bot.username}
                  </button>
                )}
              </div>
              {data.webhook?.ok ? (
                <span className="flex items-center gap-1 text-[13px] font-semibold text-success">
                  <CircleCheck className="size-4" /> {b.working}
                </span>
              ) : (
                <span className="flex items-center gap-1 text-[13px] font-semibold text-danger">
                  <CircleAlert className="size-4" /> {b.error}
                </span>
              )}
            </div>
            {data.webhook?.lastError && (
              <p className="mt-3 rounded-xl bg-card p-3 text-[12.5px] text-danger">{b.lastError(data.webhook.lastError)}</p>
            )}
          </div>

          {data.bot && !data.bot.hasMainWebApp && (
            <div className="space-y-2.5 rounded-2xl bg-[color-mix(in_srgb,var(--warning)_12%,transparent)] p-4 text-[14px] leading-snug">
              <b>{b.miniAppTitle}</b> {b.miniAppText}
              <ol className="list-decimal space-y-1 pl-5 text-[13.5px]">
                <li>@BotFather → /mybots → @{data.bot.username}</li>
                <li>Bot Settings → Configure Mini App → Enable Mini App</li>
                <li>{b.sendUrl}</li>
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
                  {copied ? t.common.copied : t.common.copy}
                </button>
              </div>
              <Button size="sm" variant="secondary" onClick={() => openExternal("https://t.me/BotFather")}>
                {b.openBotFather}
              </Button>
            </div>
          )}

          {isOwner && (
            <>
              <Button block variant="secondary" loading={busy && !token} icon={<RefreshCw className="size-[18px]" />} onClick={() => resetup()}>
                {b.resetup}
              </Button>
              <details className="rounded-2xl bg-bg2 p-4">
                <summary className="cursor-pointer text-[14px] font-semibold">{b.changeToken}</summary>
                <p className="mt-2 text-[13px] text-muted">{b.changeTokenText}</p>
                <Input className="mt-3 bg-card font-mono text-[14px]" value={token} onChange={(e) => setToken(e.target.value.trim())} placeholder="123456789:AA..." />
                <Button className="mt-2" block loading={busy && !!token} disabled={token.length < 30} onClick={() => resetup(token)}>
                  {b.connectNew}
                </Button>
              </details>
            </>
          )}
        </>
      )}
    </Section>
  );
}
