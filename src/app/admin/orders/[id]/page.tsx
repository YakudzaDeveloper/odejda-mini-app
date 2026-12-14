"use client";

import useSWR from "swr";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Check, Copy, MapPin, MessageCircle, Phone, ReceiptText, Store, Truck } from "lucide-react";
import type { Order } from "@/lib/types";
import { STATUS_LABELS, formatDateTime, formatMoney, formatPhone } from "@/lib/shared";
import { api, errorMessage, fetcher } from "@/lib/client/api";
import { toast, useCatalog } from "@/lib/client/store";
import { copyText, haptic, openExternal, openTelegramChat } from "@/lib/client/tg";
import { StatusBadge, StatusTimeline } from "@/components/shop/OrderBits";
import { useOverview } from "@/components/admin/bits";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Field";
import { Img } from "@/components/ui/Img";
import { Sheet } from "@/components/ui/Sheet";
import { Avatar, Chip, EmptyState, PageSpinner, Row } from "@/components/ui/misc";

type Action = "confirm_payment" | "reject_payment" | "ship" | "ready" | "complete" | "cancel";

const REJECT_REASONS = ["Toʻlov hali tushmadi", "Summa mos emas", "Chek aniq koʻrinmayapti", "Notoʻgʻri kartaga oʻtkazilgan"];
const CANCEL_REASONS = ["Mijoz bekor qildi", "Mahsulot tugab qoldi", "Toʻlov qilinmadi", "Mijoz bilan bogʻlanib boʻlmadi"];

export default function AdminOrderPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, mutate } = useSWR<{ order: Order }>(`/api/admin/orders/${id}`, fetcher);
  const overview = useOverview();
  const [busy, setBusy] = useState<Action | null>(null);
  const [reasonFor, setReasonFor] = useState<"reject_payment" | "cancel" | null>(null);
  const [reason, setReason] = useState("");
  const [receiptOpen, setReceiptOpen] = useState(false);

  if (error) return <EmptyState icon={<ReceiptText className="size-9" />} title="Buyurtma topilmadi" text={error.message} />;
  if (!data) return <PageSpinner />;
  const o = data.order;

  const run = async (action: Action, note?: string) => {
    setBusy(action);
    try {
      const res = await api<{ order: Order }>(`/api/admin/orders/${o.id}`, { body: { action, note: note || null } });
      haptic.success();
      await mutate(res, { revalidate: false });
      overview.mutate();
      if (action === "confirm_payment" || action === "cancel") useCatalog.getState().markDirty();
      toast.success("Holat yangilandi — mijozga xabar yuborildi");
      setReasonFor(null);
      setReason("");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const customerName = [o.customer?.firstName, o.customer?.lastName].filter(Boolean).join(" ");

  return (
    <main className="page pb-10">
      <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-4">
        <div>
          <h1 className="text-[26px] font-extrabold tracking-[-0.02em]">#{o.number}</h1>
          <p className="text-[13px] text-muted">{formatDateTime(o.createdAt)}</p>
        </div>
        <StatusBadge status={o.status} />
      </div>

      {/* Asosiy amallar */}
      <section className="space-y-2 px-4">
        {(o.status === "payment_review" || o.status === "awaiting_payment") && (
          <>
            {o.status === "payment_review" && o.receiptUrl && (
              <button type="button" onClick={() => setReceiptOpen(true)} className="pressable block w-full overflow-hidden rounded-2xl bg-bg2 p-3 text-left">
                <div className="mb-2 flex items-center gap-2 text-[14px] font-semibold">
                  <ReceiptText className="size-[18px]" /> Mijoz yuborgan chek
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={o.receiptUrl} alt="Chek" className="max-h-[320px] w-full rounded-xl bg-card object-contain" />
              </button>
            )}
            {o.status === "awaiting_payment" && (
              <div className="rounded-2xl bg-[color-mix(in_srgb,var(--warning)_12%,transparent)] p-3.5 text-[14px]">
                Mijoz hali chek yubormagan.{o.paymentNote ? ` Oxirgi chek rad etilgan: ${o.paymentNote}.` : ""}
              </div>
            )}
            <Button size="lg" block loading={busy === "confirm_payment"} onClick={() => run("confirm_payment")}>
              ✅ Toʻlovni tasdiqlash · {formatMoney(o.total)}
            </Button>
            {o.status === "payment_review" && (
              <Button size="lg" block variant="secondary" onClick={() => setReasonFor("reject_payment")}>
                ↩️ Chekni rad etish
              </Button>
            )}
          </>
        )}
        {o.status === "confirmed" &&
          (o.deliveryType === "courier" ? (
            <Button size="lg" block loading={busy === "ship"} onClick={() => run("ship")}>
              🚚 Yoʻlga chiqdi
            </Button>
          ) : (
            <Button size="lg" block loading={busy === "ready"} onClick={() => run("ready")}>
              🏬 Olib ketishga tayyor
            </Button>
          ))}
        {["confirmed", "shipping", "ready"].includes(o.status) && (
          <Button
            size="lg"
            block
            variant={o.status === "confirmed" ? "secondary" : "primary"}
            loading={busy === "complete"}
            onClick={() => run("complete")}
          >
            🎉 Yakunlandi (topshirildi)
          </Button>
        )}
        {o.receiptUrl && o.status !== "payment_review" && (
          <Button block variant="secondary" icon={<ReceiptText className="size-[18px]" />} onClick={() => setReceiptOpen(true)}>
            Chekni koʻrish
          </Button>
        )}
      </section>

      {o.status === "cancelled" && (
        <div className="mx-4 rounded-2xl bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] p-4 text-[14px] text-danger">
          <b>Bekor qilingan.</b> {o.cancelReason}
        </div>
      )}

      <section className="mt-6 px-4">
        <h2 className="mb-3 text-[17px] font-bold">Mijoz</h2>
        <div className="rounded-2xl bg-bg2 p-4">
          <div className="flex items-center gap-3">
            <Avatar src={o.customer?.photoUrl} name={customerName || o.customerName} size={46} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-semibold">{o.customerName}</div>
              <div className="truncate text-[13px] text-muted">
                {o.customer?.username ? `@${o.customer.username} · ` : ""}
                {o.customer?.ordersCount ?? 1} ta buyurtma
              </div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Button
              size="sm"
              variant="soft"
              icon={<Phone className="size-4" />}
              onClick={() => openExternal(`tel:${o.phone}`)}
            >
              Qoʻngʻiroq
            </Button>
            <Button
              size="sm"
              variant="soft"
              icon={<MessageCircle className="size-4" />}
              disabled={!o.customer?.username}
              onClick={() => o.customer?.username && openTelegramChat(o.customer.username)}
            >
              Yozish
            </Button>
            <CopyPhone phone={o.phone} />
          </div>
          <div className="mt-3 text-[15px] font-medium tabular">{formatPhone(o.phone)}</div>
        </div>
      </section>

      <section className="mt-6 px-4">
        <h2 className="mb-3 text-[17px] font-bold">Yetkazish</h2>
        <div className="space-y-2 rounded-2xl bg-bg2 p-4 text-[14px]">
          <div className="flex gap-2.5">
            {o.deliveryType === "courier" ? <Truck className="size-5 shrink-0" /> : <Store className="size-5 shrink-0" />}
            <div>
              <div className="font-semibold">{o.deliveryType === "courier" ? "Kuryer orqali" : "Doʻkondan olib ketadi"}</div>
              {o.address && <div className="text-muted">{o.address}</div>}
            </div>
          </div>
          {o.location && (
            <Button
              size="sm"
              variant="soft"
              icon={<MapPin className="size-4" />}
              onClick={() => openExternal(`https://maps.google.com/?q=${o.location!.lat},${o.location!.lng}`)}
            >
              Xaritada ochish
            </Button>
          )}
          {o.comment && <div className="rounded-xl bg-card p-3 text-muted">«{o.comment}»</div>}
        </div>
      </section>

      <section className="mt-6 px-4">
        <h2 className="mb-3 text-[17px] font-bold">Mahsulotlar</h2>
        <div className="rounded-2xl bg-bg2 px-4">
          {o.items.map((it) => (
            <Link key={it.variantId} href={`/admin/products/${it.productId}`} className="flex gap-3 border-b border-line py-3 last:border-b-0">
              <div className="w-12 shrink-0">
                <Img image={it.image ? { url: it.image } : null} aspect="3/4" rounded="rounded-lg" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="line-clamp-2 text-[14px] font-medium">{it.title}</div>
                <div className="text-[12.5px] text-muted">
                  {[it.size && `Oʻlcham: ${it.size}`, it.colorName].filter(Boolean).join(" · ")}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[14px] font-semibold tabular">{formatMoney(it.price * it.qty)}</div>
                <div className="text-[12.5px] text-muted">{it.qty} dona</div>
              </div>
            </Link>
          ))}
        </div>
        <div className="mt-3 rounded-2xl bg-bg2 px-4 py-3">
          <Row label="Mahsulotlar" value={formatMoney(o.subtotal)} />
          {o.discount > 0 && <Row label={`Chegirma${o.promoCode ? ` (${o.promoCode})` : ""}`} value={`−${formatMoney(o.discount)}`} />}
          {o.deliveryType === "courier" && <Row label="Yetkazish" value={o.deliveryFee ? formatMoney(o.deliveryFee) : "Bepul"} />}
          <div className="my-2 border-t border-line" />
          <Row label="Jami" value={formatMoney(o.total)} strong />
        </div>
      </section>

      <section className="mt-6 px-4">
        <h2 className="mb-3 text-[17px] font-bold">Tarix</h2>
        <div className="rounded-2xl bg-bg2 p-4">
          {o.status === "cancelled" ? (
            <div className="space-y-2 text-[14px]">
              {o.events?.map((e, i) => (
                <div key={i} className="flex justify-between gap-3">
                  <span>{STATUS_LABELS[e.status]}{e.note ? ` — ${e.note}` : ""}</span>
                  <span className="text-muted">{formatDateTime(e.createdAt)}</span>
                </div>
              ))}
            </div>
          ) : (
            <StatusTimeline order={o} />
          )}
        </div>
      </section>

      {!["completed", "cancelled"].includes(o.status) && (
        <div className="mt-6 px-4">
          <button type="button" onClick={() => setReasonFor("cancel")} className="h-11 w-full text-[14px] font-semibold text-danger">
            Buyurtmani bekor qilish
          </button>
        </div>
      )}

      <Sheet
        open={!!reasonFor}
        onClose={() => setReasonFor(null)}
        title={reasonFor === "cancel" ? "Bekor qilish sababi" : "Rad etish sababi"}
        footer={
          <Button
            block
            size="lg"
            variant={reasonFor === "cancel" ? "danger" : "primary"}
            loading={busy === reasonFor}
            onClick={() => reasonFor && run(reasonFor, reason)}
          >
            {reasonFor === "cancel" ? "Bekor qilish" : "Rad etish"}
          </Button>
        }
      >
        <div className="flex flex-wrap gap-2">
          {(reasonFor === "cancel" ? CANCEL_REASONS : REJECT_REASONS).map((r) => (
            <Chip key={r} active={reason === r} onClick={() => setReason(r)}>
              {r}
            </Chip>
          ))}
        </div>
        <Textarea className="mt-3" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Yoki oʻzingiz yozing (mijozga yuboriladi)" />
        {reasonFor === "cancel" && (
          <p className="mt-2 text-[13px] text-muted">Bekor qilinganda mahsulotlar omborga qaytariladi va mijozga xabar boradi.</p>
        )}
      </Sheet>

      <Sheet open={receiptOpen} onClose={() => setReceiptOpen(false)} title="Chek" full>
        {o.receiptUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={o.receiptUrl} alt="Chek" className="w-full rounded-xl" />
        )}
      </Sheet>
    </main>
  );
}

function CopyPhone({ phone }: { phone: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      size="sm"
      variant="soft"
      icon={done ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
      onClick={async () => {
        if (await copyText(phone)) {
          haptic.success();
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        }
      }}
    >
      {done ? "Olindi" : "Nusxa"}
    </Button>
  );
}
