"use client";

import useSWR from "swr";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { Check, CircleAlert, Copy, CreditCard, MapPin, Phone, Store, Truck, Upload } from "lucide-react";
import type { Order } from "@/lib/types";
import { formatCard, formatDateTime, formatMoney, formatPhone } from "@/lib/shared";
import { api, errorMessage, fetcher } from "@/lib/client/api";
import { compressReceipt } from "@/lib/client/image";
import { toast, useCatalog, useSession } from "@/lib/client/store";
import { confirmDialog, copyText, haptic, inTelegram, openExternal, openTelegramChat } from "@/lib/client/tg";
import { StatusBadge, StatusTimeline } from "@/components/shop/OrderBits";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Field";
import { Img } from "@/components/ui/Img";
import { EmptyState, PageSpinner, Row, TelegramIcon } from "@/components/ui/misc";

function CopyButton({ text, label = "Nusxa" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        if (await copyText(text)) {
          haptic.success();
          setDone(true);
          setTimeout(() => setDone(false), 1800);
        }
      }}
      className="pressable flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-card px-3 text-[13px] font-semibold"
    >
      {done ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
      {done ? "Olindi" : label}
    </button>
  );
}

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const isNew = params.get("new") === "1";
  const settings = useCatalog((s) => s.catalog?.settings);
  const { data, error, isLoading, mutate } = useSWR<{ order: Order }>(inTelegram() ? `/api/orders/${id}` : null, fetcher, {
    refreshInterval: (d) => (d?.order && ["payment_review", "confirmed", "shipping"].includes(d.order.status) ? 20000 : 0),
  });
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!inTelegram()) {
    return <EmptyState icon={<CreditCard className="size-9" />} title="Telegram orqali oching" text="Buyurtmani koʻrish uchun doʻkonni Telegram orqali oching." />;
  }
  if (isLoading) return <PageSpinner />;
  if (error || !data) {
    return (
      <EmptyState
        icon={<CircleAlert className="size-9" strokeWidth={1.5} />}
        title="Buyurtma topilmadi"
        text={error?.message}
        action={<Button onClick={() => router.replace("/orders")}>Buyurtmalarim</Button>}
      />
    );
  }
  const order = data.order;
  const cards = (settings?.cards ?? []).filter((c) => c.number);
  const needsPayment = order.status === "awaiting_payment";

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const blob = await compressReceipt(file);
      const form = new FormData();
      form.append("file", new File([blob], "chek.jpg", { type: blob.type }));
      const res = await api<{ order: Order }>(`/api/orders/${order.id}/receipt`, { form, method: "POST" });
      haptic.success();
      toast.success("Chek yuborildi! Tez orada tekshiramiz.");
      await mutate({ order: { ...order, ...res.order, events: order.events } }, { revalidate: true });
      useSession.getState().load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const cancel = async () => {
    if (!(await confirmDialog(`#${order.number} buyurtmani bekor qilasizmi?`))) return;
    try {
      await api(`/api/orders/${order.id}/cancel`, { method: "POST", body: {} });
      toast.show("Buyurtma bekor qilindi");
      await mutate();
      useCatalog.getState().load({ fresh: true });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <main className="page mx-auto max-w-[640px] pb-10">
      {isNew ? (
        <div className="flex flex-col items-center px-6 pt-8 pb-6 text-center">
          <div className="flex size-20 items-center justify-center rounded-full bg-success text-white animate-pop">
            <Check className="size-10" strokeWidth={3} />
          </div>
          <h1 className="mt-5 text-[24px] font-extrabold tracking-[-0.02em]">Buyurtma qabul qilindi!</h1>
          <p className="mt-1.5 text-[15px] text-muted">
            Buyurtma raqami <b className="text-text">#{order.number}</b>. Endi toʻlovni amalga oshiring.
          </p>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-4">
          <div>
            <h1 className="text-[26px] font-extrabold tracking-[-0.02em]">#{order.number}</h1>
            <p className="text-[13px] text-muted">{formatDateTime(order.createdAt)}</p>
          </div>
          <StatusBadge status={order.status} />
        </div>
      )}

      {needsPayment && (
        <section className="mx-4 rounded-[22px] bg-bg2 p-4 animate-slide-up">
          {order.paymentNote && (
            <div className="mb-4 flex gap-2.5 rounded-2xl bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] p-3 text-[14px] text-danger">
              <CircleAlert className="mt-0.5 size-5 shrink-0" />
              <div>
                <b>Chek tasdiqlanmadi.</b> {order.paymentNote}. Iltimos, toʻgʻri chekni qayta yuklang.
              </div>
            </div>
          )}
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="text-[13px] text-muted">Toʻlov summasi</div>
              <div className="text-[28px] leading-tight font-extrabold tracking-[-0.02em] tabular">{formatMoney(order.total)}</div>
            </div>
            <CopyButton text={String(order.total)} label="Summa" />
          </div>

          {cards.length ? (
            <div className="mt-4 space-y-2">
              {cards.map((c) => (
                <div key={c.number} className="rounded-2xl bg-card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold tracking-wide text-muted uppercase">{c.bank || "Karta"}</span>
                    <CreditCard className="size-5 text-faint" />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate font-mono text-[17px] font-semibold whitespace-nowrap">{formatCard(c.number)}</span>
                    <CopyButton text={c.number.replace(/\D/g, "")} />
                  </div>
                  {c.holder && <div className="mt-1 text-[13px] text-muted">{c.holder}</div>}
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-[14px] text-muted">Karta maʼlumotlari tez orada sizga Telegram orqali yuboriladi.</p>
          )}

          <ol className="mt-4 space-y-2 text-[14px]">
            <li className="flex gap-2.5">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-[12px] font-bold text-accent-fg">1</span>
              <span className="pt-0.5">Summani yuqoridagi kartaga ilova (Click, Payme, bank ilovasi) orqali oʻtkazing.</span>
            </li>
            <li className="flex gap-2.5">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-[12px] font-bold text-accent-fg">2</span>
              <span className="pt-0.5">Toʻlov chekining skrinshotini shu yerga yuklang.</span>
            </li>
          </ol>
          {settings?.paymentNote && <p className="mt-3 text-[13px] text-muted">{settings.paymentNote}</p>}

          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
          <Button
            size="lg"
            block
            className="mt-4"
            loading={uploading}
            icon={<Upload className="size-5" />}
            onClick={() => fileRef.current?.click()}
          >
            Chekni yuklash
          </Button>
          <p className="mt-2.5 text-center text-[12.5px] text-faint">Chekni bot chatiga rasm qilib yuborsangiz ham boʻladi</p>
        </section>
      )}

      {order.status === "payment_review" && (
        <section className="mx-4 flex gap-3 rounded-2xl bg-[color-mix(in_srgb,var(--info)_12%,transparent)] p-4">
          <CircleAlert className="mt-0.5 size-5 shrink-0 text-info" />
          <div className="text-[14px] leading-snug">
            <b>Chekingiz tekshirilmoqda.</b> Toʻlov tasdiqlangach, Telegram orqali xabar beramiz.
            <button type="button" onClick={() => fileRef.current?.click()} className="mt-1 block font-semibold underline">
              Boshqa chek yuklash
            </button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
          </div>
        </section>
      )}

      {order.status === "cancelled" && (
        <section className="mx-4 rounded-2xl bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] p-4 text-[14px] text-danger">
          <b>Buyurtma bekor qilingan.</b> {order.cancelReason ?? ""}
        </section>
      )}

      <section className="mt-6 px-4">
        <h2 className="mb-3 text-[17px] font-bold">Holati</h2>
        <div className="rounded-2xl bg-bg2 p-4">
          {order.status === "cancelled" ? (
            <div className="text-[14px] text-muted">Bekor qilingan · {formatDateTime(order.updatedAt)}</div>
          ) : (
            <StatusTimeline order={order} />
          )}
        </div>
      </section>

      <section className="mt-6 px-4">
        <h2 className="mb-3 text-[17px] font-bold">Mahsulotlar</h2>
        <div className="rounded-2xl bg-bg2 px-4">
          {order.items.map((it) => (
            <div key={it.variantId} className="flex gap-3 border-b border-line py-3 last:border-b-0">
              <Link href={`/product/${it.productId}`} className="w-14 shrink-0">
                <Img image={it.image ? { url: it.image } : null} aspect="3/4" rounded="rounded-lg" />
              </Link>
              <div className="min-w-0 flex-1">
                <div className="line-clamp-2 text-[14px] leading-snug font-medium">{it.title}</div>
                <div className="mt-0.5 text-[12.5px] text-muted">
                  {[it.size && `Oʻlcham: ${it.size}`, it.colorName, `${it.qty} dona`].filter(Boolean).join(" · ")}
                </div>
              </div>
              <div className="text-[14px] font-semibold tabular">{formatMoney(it.price * it.qty)}</div>
            </div>
          ))}
        </div>
        <div className="mt-3 rounded-2xl bg-bg2 px-4 py-3">
          <Row label="Mahsulotlar" value={formatMoney(order.subtotal)} />
          {order.discount > 0 && (
            <Row label={`Chegirma${order.promoCode ? ` (${order.promoCode})` : ""}`} value={<span className="text-success">−{formatMoney(order.discount)}</span>} />
          )}
          {order.deliveryType === "courier" && (
            <Row label="Yetkazib berish" value={order.deliveryFee > 0 ? formatMoney(order.deliveryFee) : "Bepul"} />
          )}
          <div className="my-2 border-t border-line" />
          <Row label="Jami" value={formatMoney(order.total)} strong />
        </div>
      </section>

      <section className="mt-6 px-4">
        <h2 className="mb-3 text-[17px] font-bold">Qabul qilish</h2>
        <div className="space-y-2.5 rounded-2xl bg-bg2 p-4 text-[14px]">
          <div className="flex gap-2.5">
            {order.deliveryType === "courier" ? <Truck className="size-5 shrink-0" /> : <Store className="size-5 shrink-0" />}
            <div>
              <div className="font-semibold">{order.deliveryType === "courier" ? "Kuryer orqali yetkazish" : "Doʻkondan olib ketish"}</div>
              <div className="text-muted">
                {order.deliveryType === "courier"
                  ? order.address || (order.location ? "Lokatsiya yuborilgan" : "")
                  : settings?.pickupAddress || settings?.address}
              </div>
            </div>
          </div>
          <div className="flex gap-2.5">
            <Phone className="size-5 shrink-0" />
            <div>
              <div className="font-semibold">{order.customerName}</div>
              <div className="text-muted">{formatPhone(order.phone)}</div>
            </div>
          </div>
          {order.comment && (
            <div className="flex gap-2.5">
              <MapPin className="size-5 shrink-0 opacity-0" />
              <div className="text-muted">«{order.comment}»</div>
            </div>
          )}
        </div>
      </section>

      {order.status === "completed" && <ReviewSection order={order} onDone={() => mutate()} />}

      <section className="mt-6 space-y-2 px-4">
        {(settings?.supportUsername || settings?.phone) && (
          <div className="flex gap-2">
            {settings?.supportUsername && (
              <Button
                variant="secondary"
                className="flex-1"
                icon={<TelegramIcon className="size-[18px]" />}
                onClick={() => openTelegramChat(settings.supportUsername)}
              >
                Yozish
              </Button>
            )}
            {settings?.phone && (
              <Button
                variant="secondary"
                className="flex-1"
                icon={<Phone className="size-[18px]" />}
                onClick={() => openExternal(`tel:${settings.phone.replace(/[^\d+]/g, "")}`)}
              >
                Qoʻngʻiroq
              </Button>
            )}
          </div>
        )}
        {needsPayment && (
          <button type="button" onClick={cancel} className="h-11 w-full text-[14px] font-medium text-danger">
            Buyurtmani bekor qilish
          </button>
        )}
      </section>
    </main>
  );
}

function ReviewSection({ order, onDone }: { order: Order; onDone: () => void }) {
  const items = order.items.filter((it, i, arr) => arr.findIndex((x) => x.productId === it.productId) === i);
  return (
    <section className="mt-6 px-4">
      <h2 className="mb-1 text-[17px] font-bold">Mahsulotlarni baholang</h2>
      <p className="mb-3 text-[13.5px] text-muted">Fikringiz boshqa xaridorlarga tanlashda yordam beradi.</p>
      <div className="space-y-3">
        {items.map((it) => (
          <ReviewForm key={it.productId} item={it} existing={order.myReviews?.[it.productId]} onDone={onDone} />
        ))}
      </div>
    </section>
  );
}

function ReviewForm({
  item,
  existing,
  onDone,
}: {
  item: Order["items"][number];
  existing?: { rating: number; text: string };
  onDone: () => void;
}) {
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [text, setText] = useState(existing?.text ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(!!existing);
  return (
    <div className="rounded-2xl bg-bg2 p-4">
      <div className="flex items-center gap-3">
        <div className="w-11 shrink-0">
          <Img image={item.image ? { url: item.image } : null} aspect="3/4" rounded="rounded-lg" />
        </div>
        <div className="line-clamp-2 flex-1 text-[14px] font-medium">{item.title}</div>
      </div>
      <div className="mt-3 flex gap-1.5">
        {[1, 2, 3, 4, 5].map((s) => (
          <button
            key={s}
            type="button"
            aria-label={`${s} yulduz`}
            onClick={() => {
              haptic.select();
              setRating(s);
              setSaved(false);
            }}
            className="pressable"
          >
            <svg viewBox="0 0 24 24" className={`size-9 ${s <= rating ? "text-[#f5a524]" : "text-line"}`}>
              <path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z" />
            </svg>
          </button>
        ))}
      </div>
      {rating > 0 && (
        <div className="mt-3 space-y-2 animate-fade-in">
          <Textarea
            rows={2}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setSaved(false);
            }}
            placeholder="Mahsulot sizga yoqdimi? Oʻlchami mos keldimi? (ixtiyoriy)"
            className="bg-card"
          />
          <Button
            block
            variant={saved ? "secondary" : "primary"}
            loading={saving}
            disabled={saved}
            icon={saved ? <Check className="size-4" /> : undefined}
            onClick={async () => {
              setSaving(true);
              try {
                await api("/api/reviews", { body: { productId: item.productId, rating, text } });
                haptic.success();
                toast.success("Rahmat! Bahoyingiz saqlandi.");
                setSaved(true);
                onDone();
                useCatalog.getState().load({ fresh: true });
              } catch (err) {
                toast.error(errorMessage(err));
              } finally {
                setSaving(false);
              }
            }}
          >
            {saved ? "Saqlandi" : "Bahoni yuborish"}
          </Button>
        </div>
      )}
    </div>
  );
}
