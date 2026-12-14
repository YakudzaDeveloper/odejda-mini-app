"use client";

import useSWR from "swr";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Check, Copy, MapPin, MessageCircle, Phone, ReceiptText, Store, Truck } from "lucide-react";
import type { Order } from "@/lib/types";
import { formatPhone } from "@/lib/shared";
import { useT } from "@/lib/client/lang";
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

// Tayyor sabablar — kalit sifatida yuboriladi, mijozga uning tilida ko'rsatiladi
const REJECT_REASONS = ["@not_received", "@amount_mismatch", "@receipt_unclear", "@wrong_card"];
const CANCEL_REASONS = ["@customer_cancel", "@out_of_stock", "@not_paid", "@no_contact"];

export default function AdminOrderPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, mutate } = useSWR<{ order: Order }>(`/api/admin/orders/${id}`, fetcher);
  const overview = useOverview();
  const [busy, setBusy] = useState<Action | null>(null);
  const [reasonFor, setReasonFor] = useState<"reject_payment" | "cancel" | null>(null);
  const [reason, setReason] = useState("");
  const [receiptOpen, setReceiptOpen] = useState(false);
  const { t, money: formatMoney, dateTime, reason: reasonLabel, color } = useT();
  const a = t.admin.order;

  if (error) return <EmptyState icon={<ReceiptText className="size-9" />} title={a.notFound} text={error.message} />;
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
      toast.success(a.updated);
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
          <p className="text-[13px] text-muted">{dateTime(o.createdAt)}</p>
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
                  <ReceiptText className="size-[18px]" /> {a.receiptFrom}
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={o.receiptUrl} alt={a.receipt} className="max-h-[320px] w-full rounded-xl bg-card object-contain" />
              </button>
            )}
            {o.status === "awaiting_payment" && (
              <div className="rounded-2xl bg-[color-mix(in_srgb,var(--warning)_12%,transparent)] p-3.5 text-[14px]">
                {a.noReceipt}
                {o.paymentNote ? a.lastRejected(reasonLabel(o.paymentNote)) : ""}
              </div>
            )}
            <Button size="lg" block loading={busy === "confirm_payment"} onClick={() => run("confirm_payment")}>
              {a.confirmPayment(formatMoney(o.total))}
            </Button>
            {o.status === "payment_review" && (
              <Button size="lg" block variant="secondary" onClick={() => setReasonFor("reject_payment")}>
                {a.rejectReceipt}
              </Button>
            )}
          </>
        )}
        {o.status === "confirmed" &&
          (o.deliveryType === "courier" ? (
            <Button size="lg" block loading={busy === "ship"} onClick={() => run("ship")}>
              {a.shipped}
            </Button>
          ) : (
            <Button size="lg" block loading={busy === "ready"} onClick={() => run("ready")}>
              {a.readyPickup}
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
            {a.complete}
          </Button>
        )}
        {o.receiptUrl && o.status !== "payment_review" && (
          <Button block variant="secondary" icon={<ReceiptText className="size-[18px]" />} onClick={() => setReceiptOpen(true)}>
            {a.viewReceipt}
          </Button>
        )}
      </section>

      {o.status === "cancelled" && (
        <div className="mx-4 rounded-2xl bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] p-4 text-[14px] text-danger">
          <b>{a.cancelledTitle}</b> {reasonLabel(o.cancelReason)}
        </div>
      )}

      <section className="mt-6 px-4">
        <h2 className="mb-3 text-[17px] font-bold">{a.customer}</h2>
        <div className="rounded-2xl bg-bg2 p-4">
          <div className="flex items-center gap-3">
            <Avatar src={o.customer?.photoUrl} name={customerName || o.customerName} size={46} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-semibold">{o.customerName}</div>
              <div className="truncate text-[13px] text-muted">
                {o.customer?.username ? `@${o.customer.username} · ` : ""}
                {a.customerOrders(o.customer?.ordersCount ?? 1)}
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
              {a.call}
            </Button>
            <Button
              size="sm"
              variant="soft"
              icon={<MessageCircle className="size-4" />}
              disabled={!o.customer?.username}
              onClick={() => o.customer?.username && openTelegramChat(o.customer.username)}
            >
              {a.write}
            </Button>
            <CopyPhone phone={o.phone} />
          </div>
          <div className="mt-3 text-[15px] font-medium tabular">{formatPhone(o.phone)}</div>
        </div>
      </section>

      <section className="mt-6 px-4">
        <h2 className="mb-3 text-[17px] font-bold">{a.delivery}</h2>
        <div className="space-y-2 rounded-2xl bg-bg2 p-4 text-[14px]">
          <div className="flex gap-2.5">
            {o.deliveryType === "courier" ? <Truck className="size-5 shrink-0" /> : <Store className="size-5 shrink-0" />}
            <div>
              <div className="font-semibold">{o.deliveryType === "courier" ? a.courier : a.pickup}</div>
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
              {a.openMap}
            </Button>
          )}
          {o.comment && <div className="rounded-xl bg-card p-3 text-muted">«{o.comment}»</div>}
        </div>
      </section>

      <section className="mt-6 px-4">
        <h2 className="mb-3 text-[17px] font-bold">{a.items}</h2>
        <div className="rounded-2xl bg-bg2 px-4">
          {o.items.map((it) => (
            <Link key={it.variantId} href={`/admin/products/${it.productId}`} className="flex gap-3 border-b border-line py-3 last:border-b-0">
              <div className="w-12 shrink-0">
                <Img image={it.image ? { url: it.image } : null} aspect="3/4" rounded="rounded-lg" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="line-clamp-2 text-[14px] font-medium">{it.title}</div>
                <div className="text-[12.5px] text-muted">
                  {[it.size && t.cart.size(it.size), it.colorName && color(it.colorName)].filter(Boolean).join(" · ")}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[14px] font-semibold tabular">{formatMoney(it.price * it.qty)}</div>
                <div className="text-[12.5px] text-muted">{t.common.pcs(it.qty)}</div>
              </div>
            </Link>
          ))}
        </div>
        <div className="mt-3 rounded-2xl bg-bg2 px-4 py-3">
          <Row label={a.items} value={formatMoney(o.subtotal)} />
          {o.discount > 0 && <Row label={t.order.discountRow(o.promoCode)} value={`−${formatMoney(o.discount)}`} />}
          {o.deliveryType === "courier" && (
            <Row label={a.deliveryRow} value={o.deliveryFee ? formatMoney(o.deliveryFee) : t.common.free} />
          )}
          <div className="my-2 border-t border-line" />
          <Row label={t.cart.total} value={formatMoney(o.total)} strong />
        </div>
      </section>

      <section className="mt-6 px-4">
        <h2 className="mb-3 text-[17px] font-bold">{a.history}</h2>
        <div className="rounded-2xl bg-bg2 p-4">
          {o.status === "cancelled" ? (
            <div className="space-y-2 text-[14px]">
              {o.events?.map((e, i) => (
                <div key={i} className="flex justify-between gap-3">
                  <span>
                    {t.status[e.status]}
                    {e.note ? ` — ${reasonLabel(e.note)}` : ""}
                  </span>
                  <span className="text-muted">{dateTime(e.createdAt)}</span>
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
            {a.cancelOrder}
          </button>
        </div>
      )}

      <Sheet
        open={!!reasonFor}
        onClose={() => setReasonFor(null)}
        title={reasonFor === "cancel" ? a.reasonCancel : a.reasonReject}
        footer={
          <Button
            block
            size="lg"
            variant={reasonFor === "cancel" ? "danger" : "primary"}
            loading={busy === reasonFor}
            onClick={() => reasonFor && run(reasonFor, reason)}
          >
            {reasonFor === "cancel" ? t.common.cancel : a.rejectBtn}
          </Button>
        }
      >
        <div className="flex flex-wrap gap-2">
          {(reasonFor === "cancel" ? CANCEL_REASONS : REJECT_REASONS).map((r) => (
            <Chip key={r} active={reason === r} onClick={() => setReason(r)}>
              {reasonLabel(r)}
            </Chip>
          ))}
        </div>
        <Textarea
          className="mt-3"
          rows={2}
          value={reason.startsWith("@") ? "" : reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={a.reasonPlaceholder}
        />
        {reasonFor === "cancel" && <p className="mt-2 text-[13px] text-muted">{a.cancelNote}</p>}
      </Sheet>

      <Sheet open={receiptOpen} onClose={() => setReceiptOpen(false)} title={a.receipt} full>
        {o.receiptUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={o.receiptUrl} alt={a.receipt} className="w-full rounded-xl" />
        )}
      </Sheet>
    </main>
  );
}

function CopyPhone({ phone }: { phone: string }) {
  const [done, setDone] = useState(false);
  const { t } = useT();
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
      {done ? t.common.copied : t.common.copy}
    </Button>
  );
}
