"use client";

import useSWR from "swr";
import { useState } from "react";
import { Check, Copy, Crown, Send, UserPlus, X } from "lucide-react";
import { api, errorMessage, fetcher } from "@/lib/client/api";
import { toast } from "@/lib/client/store";
import { confirmDialog, copyText, haptic, shareLink } from "@/lib/client/tg";
import { AdminHeader } from "@/components/admin/bits";
import { Button } from "@/components/ui/Button";
import { Avatar, Badge, PageSpinner } from "@/components/ui/misc";

type Admin = { id: number; role: "owner" | "admin"; name: string; username: string | null; photoUrl: string | null; isMe: boolean; fromEnv: boolean };

export default function AdminsPage() {
  const { data, mutate } = useSWR<{ admins: Admin[]; myRole: "owner" | "admin" }>("/api/admin/admins", fetcher);
  const [invite, setInvite] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  if (!data) return <PageSpinner />;
  const owner = data.myRole === "owner";

  return (
    <main className="page">
      <AdminHeader title="Adminlar" subtitle="Buyurtmalarni boshqaradigan xodimlar" />
      <div className="mx-4 overflow-hidden rounded-2xl bg-bg2">
        {data.admins.map((a) => (
          <div key={a.id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
            <Avatar src={a.photoUrl} name={a.name} size={42} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 truncate text-[15px] font-medium">
                {a.name} {a.isMe && <span className="text-muted">(siz)</span>}
              </div>
              <div className="text-[12.5px] text-muted">{a.username ? `@${a.username}` : `ID ${a.id}`}</div>
            </div>
            {a.role === "owner" ? (
              <Badge tone="accent">
                <Crown className="size-3" /> Egasi
              </Badge>
            ) : (
              <Badge>Admin</Badge>
            )}
            {owner && a.role !== "owner" && (
              <button
                type="button"
                aria-label="Olib tashlash"
                onClick={async () => {
                  if (!(await confirmDialog(`${a.name} adminlikdan olib tashlansinmi?`))) return;
                  await api(`/api/admin/admins/${a.id}`, { method: "DELETE" }).catch((e) => toast.error(errorMessage(e)));
                  mutate();
                }}
                className="flex size-8 items-center justify-center rounded-full text-danger"
              >
                <X className="size-[18px]" />
              </button>
            )}
          </div>
        ))}
      </div>

      {owner ? (
        <section className="mt-6 space-y-3 px-4">
          {invite ? (
            <div className="space-y-3 rounded-2xl bg-bg2 p-4 animate-fade-in">
              <p className="text-[14px] leading-snug">
                Bu havolani menejeringizga yuboring. U havolani bosib, botda <b>Start</b> ni bossa — admin boʻladi. Havola <b>24 soat</b> va{" "}
                <b>bir marta</b> ishlaydi.
              </p>
              <div className="rounded-xl bg-card p-3 font-mono text-[12.5px] break-all">{invite}</div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  icon={copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                  onClick={async () => {
                    if (await copyText(invite)) {
                      setCopied(true);
                      haptic.success();
                      setTimeout(() => setCopied(false), 1500);
                    }
                  }}
                >
                  {copied ? "Olindi" : "Nusxa olish"}
                </Button>
                <Button icon={<Send className="size-4" />} onClick={() => shareLink(invite, "Doʻkon admin paneliga taklif")}>
                  Yuborish
                </Button>
              </div>
            </div>
          ) : (
            <Button
              block
              size="lg"
              loading={busy}
              icon={<UserPlus className="size-5" />}
              onClick={async () => {
                setBusy(true);
                try {
                  const res = await api<{ link: string }>("/api/admin/admins/invite", { method: "POST", body: {} });
                  setInvite(res.link);
                } catch (err) {
                  toast.error(errorMessage(err));
                } finally {
                  setBusy(false);
                }
              }}
            >
              Admin qoʻshish
            </Button>
          )}
          <p className="text-[12.5px] leading-snug text-faint">
            Adminlar buyurtmalar, mahsulotlar va sozlamalarni boshqara oladi. Faqat doʻkon egasi yangi admin qoʻsha oladi va botni qayta sozlay oladi.
          </p>
        </section>
      ) : (
        <p className="mt-4 px-5 text-[13px] text-muted">Yangi admin qoʻshish uchun doʻkon egasiga murojaat qiling.</p>
      )}
    </main>
  );
}
