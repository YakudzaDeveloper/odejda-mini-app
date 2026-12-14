"use client";

import { Clock, CreditCard, MapPin, Phone, Store, Truck } from "lucide-react";
import { useT } from "@/lib/client/lang";
import { useCatalog } from "@/lib/client/store";
import { openExternal } from "@/lib/client/tg";
import { PageSpinner } from "@/components/ui/misc";

export default function InfoPage() {
  const s = useCatalog((x) => x.catalog?.settings);
  const { t, money: formatMoney, st } = useT();
  if (!s) return <PageSpinner />;
  return (
    <main className="page mx-auto max-w-[640px] space-y-6 px-4 pt-4 pb-10">
      <div>
        <h1 className="text-[26px] font-extrabold tracking-[-0.02em]">{s.storeName}</h1>
        {s.tagline && <p className="text-[15px] text-muted">{st(s, "tagline")}</p>}
      </div>
      {s.about && <p className="text-[15px] leading-relaxed whitespace-pre-line">{st(s, "about")}</p>}

      <section id="delivery" className="space-y-3">
        <h2 className="text-[19px] font-bold">{t.info.delivery}</h2>
        {s.courierEnabled && (
          <div className="flex gap-3 rounded-2xl bg-bg2 p-4 text-[14px] leading-snug">
            <Truck className="mt-0.5 size-5 shrink-0" />
            <div>
              <div className="font-semibold">{t.info.courier(s.deliveryFee > 0 ? formatMoney(s.deliveryFee) : t.info.free)}</div>
              {s.freeDeliveryFrom > 0 && s.deliveryFee > 0 && (
                <div className="text-muted">{t.info.freeFrom(formatMoney(s.freeDeliveryFrom))}</div>
              )}
              {s.deliveryNote && <div className="text-muted">{st(s, "deliveryNote")}</div>}
            </div>
          </div>
        )}
        {s.pickupEnabled && (
          <div className="flex gap-3 rounded-2xl bg-bg2 p-4 text-[14px] leading-snug">
            <Store className="mt-0.5 size-5 shrink-0" />
            <div>
              <div className="font-semibold">{t.info.pickup}</div>
              <div className="text-muted">{s.pickupAddress || st(s, "address") || t.info.pickupDefault}</div>
              {s.pickupNote && <div className="text-muted">{st(s, "pickupNote")}</div>}
            </div>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-[19px] font-bold">{t.info.payment}</h2>
        <div className="flex gap-3 rounded-2xl bg-bg2 p-4 text-[14px] leading-snug">
          <CreditCard className="mt-0.5 size-5 shrink-0" />
          <div>
            <div className="font-semibold">{t.info.cardTransfer}</div>
            <div className="text-muted">
              {t.info.paymentText}
              {s.paymentTimeoutHours > 0 && t.info.timeout(s.paymentTimeoutHours)}
            </div>
          </div>
        </div>
      </section>

      {(s.address || s.phone || s.workingHours) && (
        <section className="space-y-3">
          <h2 className="text-[19px] font-bold">{t.info.contacts}</h2>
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
                  {st(s, "address")}
                  {s.mapUrl && <span className="mt-0.5 block font-semibold underline">{t.info.openMap}</span>}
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
                {st(s, "workingHours")}
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
