"use client";

import { Clock, CreditCard, MapPin, Phone, Store, Truck } from "lucide-react";
import { formatMoney } from "@/lib/shared";
import { useCatalog } from "@/lib/client/store";
import { openExternal } from "@/lib/client/tg";
import { PageSpinner } from "@/components/ui/misc";

export default function InfoPage() {
  const s = useCatalog((st) => st.catalog?.settings);
  if (!s) return <PageSpinner />;
  return (
    <main className="page mx-auto max-w-[640px] space-y-6 px-4 pt-4 pb-10">
      <div>
        <h1 className="text-[26px] font-extrabold tracking-[-0.02em]">{s.storeName}</h1>
        {s.tagline && <p className="text-[15px] text-muted">{s.tagline}</p>}
      </div>
      {s.about && <p className="text-[15px] leading-relaxed whitespace-pre-line">{s.about}</p>}

      <section id="delivery" className="space-y-3">
        <h2 className="text-[19px] font-bold">Yetkazib berish</h2>
        {s.courierEnabled && (
          <div className="flex gap-3 rounded-2xl bg-bg2 p-4 text-[14px] leading-snug">
            <Truck className="mt-0.5 size-5 shrink-0" />
            <div>
              <div className="font-semibold">Kuryer orqali — {s.deliveryFee > 0 ? formatMoney(s.deliveryFee) : "bepul"}</div>
              {s.freeDeliveryFrom > 0 && s.deliveryFee > 0 && (
                <div className="text-muted">{formatMoney(s.freeDeliveryFrom)} dan ortiq xaridda — bepul</div>
              )}
              {s.deliveryNote && <div className="text-muted">{s.deliveryNote}</div>}
            </div>
          </div>
        )}
        {s.pickupEnabled && (
          <div className="flex gap-3 rounded-2xl bg-bg2 p-4 text-[14px] leading-snug">
            <Store className="mt-0.5 size-5 shrink-0" />
            <div>
              <div className="font-semibold">Doʻkondan olib ketish — bepul</div>
              <div className="text-muted">{s.pickupAddress || s.address || "Buyurtma tayyor boʻlgach xabar beramiz"}</div>
              {s.pickupNote && <div className="text-muted">{s.pickupNote}</div>}
            </div>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-[19px] font-bold">Toʻlov</h2>
        <div className="flex gap-3 rounded-2xl bg-bg2 p-4 text-[14px] leading-snug">
          <CreditCard className="mt-0.5 size-5 shrink-0" />
          <div>
            <div className="font-semibold">Kartaga oʻtkazma</div>
            <div className="text-muted">
              Buyurtma berganingizdan soʻng karta raqami koʻrsatiladi. Pulni Click, Payme yoki bank ilovasi orqali oʻtkazib,
              chek skrinshotini yuklaysiz. Toʻlov tekshirilgach, buyurtma tayyorlanadi.
              {s.paymentTimeoutHours > 0 && ` Toʻlov ${s.paymentTimeoutHours} soat ichida qilinmasa, buyurtma bekor boʻladi.`}
            </div>
          </div>
        </div>
      </section>

      {(s.address || s.phone || s.workingHours) && (
        <section className="space-y-3">
          <h2 className="text-[19px] font-bold">Aloqa</h2>
          <div className="divide-y divide-line rounded-2xl bg-bg2">
            {s.address && (
              <button
                type="button"
                disabled={!s.mapUrl}
                onClick={() => s.mapUrl && openExternal(s.mapUrl)}
                className="flex w-full gap-3 p-4 text-left text-[14px]"
              >
                <MapPin className="size-5 shrink-0" />
                <span>
                  {s.address}
                  {s.mapUrl && <span className="mt-0.5 block font-semibold underline">Xaritada ochish</span>}
                </span>
              </button>
            )}
            {s.phone && (
              <button
                type="button"
                onClick={() => openExternal(`tel:${s.phone.replace(/[^\d+]/g, "")}`)}
                className="flex w-full gap-3 p-4 text-left text-[14px]"
              >
                <Phone className="size-5 shrink-0" />
                {s.phone}
              </button>
            )}
            {s.workingHours && (
              <div className="flex gap-3 p-4 text-[14px]">
                <Clock className="size-5 shrink-0" />
                {s.workingHours}
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
