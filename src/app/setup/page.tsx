"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Bot, Check, CircleAlert, CircleCheck, Copy, ExternalLink, KeyRound, LoaderCircle, Lock, ShieldCheck } from "lucide-react";
import { api, errorMessage } from "@/lib/client/api";
import { copyText } from "@/lib/client/tg";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";

type Status = {
  valid: boolean;
  configured?: boolean;
  hasOwner?: boolean;
  bot?: { username: string; name: string; hasMainWebApp: boolean } | null;
  claimLink?: string | null;
  appUrl?: string;
};

function Step({ n, done, title, children }: { n: number; done?: boolean; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex gap-3.5">
      <span
        className={`flex size-8 shrink-0 items-center justify-center rounded-full text-[14px] font-bold ${done ? "bg-success text-white" : "bg-accent text-accent-fg"}`}
      >
        {done ? <Check className="size-4" strokeWidth={3} /> : n}
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <h3 className={`text-[16px] font-bold ${done ? "text-muted" : ""}`}>{title}</h3>
        {children && <div className="mt-2 space-y-3 text-[14.5px] leading-relaxed">{children}</div>}
      </div>
    </div>
  );
}

function CopyRow({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-xl bg-bg2 p-2 pl-3">
      <span className="min-w-0 flex-1 truncate font-mono text-[13px]">{text}</span>
      <button
        type="button"
        onClick={async () => {
          if (await copyText(text)) {
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          }
        }}
        className="flex h-8 shrink-0 items-center gap-1 rounded-lg bg-card px-2.5 text-[12.5px] font-semibold"
      >
        {done ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        {done ? "Olindi" : "Nusxa"}
      </button>
    </div>
  );
}

export default function SetupPage() {
  const params = useSearchParams();
  const code = params.get("code") ?? "";
  const [status, setStatus] = useState<Status | null>(null);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setStatus(await api<Status>(`/api/setup?code=${encodeURIComponent(code)}`));
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [code]);

  useEffect(() => {
    load();
  }, [load]);

  // Egasi tasdiqlanishini kuzatamiz
  useEffect(() => {
    if (!status?.configured || status.hasOwner) return;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [status?.configured, status?.hasOwner, load]);

  const connect = async () => {
    setBusy(true);
    setError(null);
    try {
      await api("/api/setup", { body: { code, token: token.trim() } });
      setToken("");
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page mx-auto min-h-screen max-w-[560px] px-5 pt-8 pb-16">
      <div className="mb-8 flex items-center gap-3">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-fg">
          <Bot className="size-6" />
        </span>
        <div>
          <h1 className="text-[24px] leading-tight font-extrabold tracking-[-0.02em]">Botni ulash</h1>
          <p className="text-[14px] text-muted">Odejda mini app — birinchi sozlash</p>
        </div>
      </div>

      {!status ? (
        <div className="flex justify-center py-20">
          <LoaderCircle className="size-7 animate-spin text-faint" />
        </div>
      ) : !status.valid ? (
        <div className="rounded-2xl bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] p-5 text-[15px] text-danger">
          <CircleAlert className="mb-2 size-6" />
          Havola notoʻgʻri yoki toʻliq emas. Sizga yuborilgan havolani toʻliq nusxalab oching.
        </div>
      ) : status.hasOwner ? (
        <div className="space-y-6">
          <div className="rounded-2xl bg-[color-mix(in_srgb,var(--success)_12%,transparent)] p-5">
            <CircleCheck className="mb-2 size-7 text-success" />
            <h2 className="text-[19px] font-bold">Hammasi tayyor! 🎉</h2>
            <p className="mt-1 text-[15px] leading-relaxed">
              Bot ulandi va siz doʻkon egasi (admin) sifatida belgilandingiz. Endi botingizni oching va admin paneldan karta raqami hamda
              mahsulotlaringizni kiriting.
            </p>
          </div>
          {status.bot && (
            <Button size="lg" block icon={<ExternalLink className="size-5" />} onClick={() => window.open(`https://t.me/${status.bot!.username}`, "_blank")}>
              @{status.bot.username} ni ochish
            </Button>
          )}
          {status.bot && !status.bot.hasMainWebApp && status.appUrl && <MiniAppGuide username={status.bot.username} appUrl={status.appUrl} />}
        </div>
      ) : (
        <div className="space-y-8">
          <Step n={1} done={status.configured} title={status.configured ? `Bot ulandi: @${status.bot?.username}` : "Bot tokenini kiriting"}>
            {!status.configured && (
              <>
                <p>
                  <b>@BotFather</b> chatini oching va botni yaratganingizda kelgan xabardan tokenni nusxalang. U{" "}
                  <span className="font-mono text-[13px]">7123456789:AAF...</span> koʻrinishida boʻladi.
                </p>
                <p className="text-[13.5px] text-muted">
                  Tokenni topa olmasangiz: @BotFather → <span className="font-mono">/mybots</span> → botingiz → <b>API Token</b>.
                </p>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-faint" />
                  <Input
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="Tokenni shu yerga qoʻying"
                    autoComplete="off"
                    spellCheck={false}
                    className="pl-12 font-mono text-[15px]"
                  />
                </div>
                {error && <p className="text-[14px] text-danger">{error}</p>}
                <Button size="lg" block loading={busy} disabled={token.trim().length < 30} onClick={connect}>
                  Botni ulash
                </Button>
                <p className="flex items-start gap-2 text-[12.5px] text-faint">
                  <Lock className="mt-0.5 size-3.5 shrink-0" />
                  Token faqat sizning serveringizga shifrlangan holda saqlanadi va hech kimga koʻrsatilmaydi.
                </p>
              </>
            )}
          </Step>

          {status.configured && (
            <>
              <Step n={2} title="Oʻzingizni admin qiling">
                <p>
                  Quyidagi tugmani bosing — Telegram'da botingiz ochiladi. U yerda <b>«Start»</b> (yoki «Boshlash») tugmasini bosing. Bot sizni doʻkon
                  egasi sifatida taniydi.
                </p>
                {status.claimLink && (
                  <Button size="lg" block icon={<ShieldCheck className="size-5" />} onClick={() => window.open(status.claimLink!, "_blank")}>
                    Botni ochib, admin boʻlish
                  </Button>
                )}
                <p className="flex items-center gap-2 text-[13px] text-muted">
                  <LoaderCircle className="size-4 animate-spin" />
                  Siz «Start» ni bosishingizni kutyapmiz...
                </p>
                <p className="text-[12.5px] text-faint">Diqqat: bu havolani boshqalarga bermang — uni birinchi ochgan odam doʻkon egasi boʻladi.</p>
              </Step>
              {status.bot && status.appUrl && (
                <Step n={3} title="BotFather'da Mini App'ni yoqing">
                  <MiniAppGuide username={status.bot.username} appUrl={status.appUrl} plain />
                </Step>
              )}
            </>
          )}
        </div>
      )}
    </main>
  );
}

function MiniAppGuide({ username, appUrl, plain }: { username: string; appUrl: string; plain?: boolean }) {
  return (
    <div className={plain ? "space-y-3" : "space-y-3 rounded-2xl bg-bg2 p-5 text-[14.5px] leading-relaxed"}>
      {!plain && <h3 className="text-[16px] font-bold">Oxirgi qadam: BotFather'da Mini App'ni yoqing</h3>}
      <p>Bu bot profilida «Open» tugmasini chiqaradi va mahsulot havolalarini ulashish imkonini beradi.</p>
      <ol className="list-decimal space-y-1.5 pl-5">
        <li>
          <b>@BotFather</b> ni oching → <span className="font-mono">/mybots</span> → <b>@{username}</b>
        </li>
        <li>
          <b>Bot Settings</b> → <b>Configure Mini App</b> → <b>Enable Mini App</b>
        </li>
        <li>Quyidagi manzilni nusxalab, BotFather'ga yuboring:</li>
      </ol>
      <CopyRow text={appUrl} />
      <Button variant="secondary" block onClick={() => window.open("https://t.me/BotFather", "_blank")}>
        BotFather'ni ochish
      </Button>
    </div>
  );
}
