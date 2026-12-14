"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import type { Order, OrderStatus } from "@/lib/types";
import { STATUS_LABELS, STATUS_TONE, formatDateTime, formatMoney } from "@/lib/shared";
import { Img } from "@/components/ui/Img";
import { Badge } from "@/components/ui/misc";

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{STATUS_LABELS[status]}</Badge>;
}

export function OrderCard({ order, href }: { order: Order; href: string }) {
  const count = order.items.reduce((s, i) => s + i.qty, 0);
  return (
    <Link href={href} className="pressable block rounded-2xl bg-bg2 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-[16px] font-bold">#{order.number}</div>
          <div className="text-[12.5px] text-muted">{formatDateTime(order.createdAt)}</div>
        </div>
        <StatusBadge status={order.status} />
      </div>
      <div className="mt-3 flex items-center gap-2">
        {order.items.slice(0, 4).map((it) => (
          <div key={it.variantId} className="w-11 shrink-0">
            <Img image={it.image ? { url: it.image } : null} aspect="3/4" rounded="rounded-lg" />
          </div>
        ))}
        {order.items.length > 4 && (
          <span className="flex h-[58px] w-11 items-center justify-center rounded-lg bg-card text-[13px] font-semibold text-muted">
            +{order.items.length - 4}
          </span>
        )}
        <div className="ml-auto text-right">
          <div className="text-[16px] font-bold tabular">{formatMoney(order.total)}</div>
          <div className="text-[12.5px] text-muted">{count} ta mahsulot</div>
        </div>
      </div>
    </Link>
  );
}

const FLOW_COURIER: OrderStatus[] = ["awaiting_payment", "payment_review", "confirmed", "shipping", "completed"];
const FLOW_PICKUP: OrderStatus[] = ["awaiting_payment", "payment_review", "confirmed", "ready", "completed"];
const STEP_LABEL: Partial<Record<OrderStatus, string>> = {
  awaiting_payment: "Buyurtma qabul qilindi",
  payment_review: "Chek tekshirilmoqda",
  confirmed: "Toʻlov tasdiqlandi",
  shipping: "Yoʻlda",
  ready: "Olib ketishga tayyor",
  completed: "Yakunlandi",
};

export function StatusTimeline({ order }: { order: Order }) {
  if (order.status === "cancelled") return null;
  const flow = order.deliveryType === "courier" ? FLOW_COURIER : FLOW_PICKUP;
  const current = flow.indexOf(order.status);
  const timeOf = (st: OrderStatus) => order.events?.filter((e) => e.status === st).pop()?.createdAt;
  return (
    <ol className="relative">
      {flow.map((st, i) => {
        const done = i < current || order.status === "completed";
        const active = i === current && order.status !== "completed";
        const t = i === 0 ? order.createdAt : timeOf(st);
        return (
          <li key={st} className="relative flex gap-3 pb-4 last:pb-0">
            {i < flow.length - 1 && (
              <span className={`absolute top-6 left-[11px] h-[calc(100%-20px)] w-0.5 ${done ? "bg-success" : "bg-line"}`} />
            )}
            <span
              className={`relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full ${
                done ? "bg-success text-white" : active ? "bg-accent text-accent-fg" : "bg-line text-transparent"
              }`}
            >
              {done ? <Check className="size-3.5" strokeWidth={3} /> : active ? <span className="size-2 rounded-full bg-accent-fg" /> : null}
            </span>
            <div className="-mt-0.5">
              <div className={`text-[14.5px] ${active ? "font-bold" : done ? "font-medium" : "text-faint"}`}>{STEP_LABEL[st]}</div>
              {t && (done || active) && <div className="text-[12px] text-muted">{formatDateTime(t)}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
