"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CircleCheck, CreditCard, LocateFixed, MapPin, Smartphone, Store, Truck } from "lucide-react";
import { computeDelivery, normalizePhone } from "@/lib/shared";
import { useT } from "@/lib/client/lang";
import type { DeliveryType, Order } from "@/lib/types";
import { useCartLines } from "@/lib/client/cart";
import { toast, useCart, useCatalog, useCatalogView, useSession } from "@/lib/client/store";
import { api, ApiClientError, errorMessage } from "@/lib/client/api";
import { getLocation, haptic, inTelegram, requestPhone, requestWriteAccess, tg } from "@/lib/client/tg";
import { markReplace } from "@/components/telegram/AppRoot";
import { MainButton } from "@/components/telegram/MainButton";
import { Field, Input, PhoneInput, Textarea } from "@/components/ui/Field";
import { Img } from "@/components/ui/Img";
import { Button } from "@/components/ui/Button";
import { EmptyState, Row, Segmented, Spinner } from "@/components/ui/misc";

const DRAFT_KEY = "odejda:checkout:v1";

export default function CheckoutPage() {
  const router = useRouter();
  const cart = useCartLines();
  const clear = useCart((s) => s.clear);
  const promo = useCart((s) => s.promo);
  const settings = useCatalog((s) => s.catalog?.settings);
  const { catalog } = useCatalogView();
  const session = useSession((s) => s.session);
  const sessionStatus = useSession((s) => s.status);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [delivery, setDelivery] = useState<DeliveryType>("courier");
  const [address, setAddress] = useState("");
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const filled = useRef(false);
  const done = useRef(false);
  const { t, money: formatMoney, st } = useT();

  // Avvalgi ma'lumotlarni to'ldirish
  useEffect(() => {
    if (filled.current) return;
    if (sessionStatus === "loading" || sessionStatus === "idle") return;
    filled.current = true;
    let draft: Partial<{ name: string; phone: string; address: string; delivery: DeliveryType }> = {};
    try {
      draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}");
    } catch {
      draft = {};
    }
    const u = tg()?.initDataUnsafe.user;
    setName(draft.name || session?.saved.name || [u?.first_name, u?.last_name].filter(Boolean).join(" ") || "");
    setPhone(draft.phone || session?.saved.phone || "");
    setAddress(draft.address || session?.saved.address || "");
    if (draft.delivery) setDelivery(draft.delivery);
  }, [sessionStatus, session]);

  useEffect(() => {
    if (!settings) return;
    if (delivery === "courier" && !settings.courierEnabled) setDelivery("pickup");
    if (delivery === "pickup" && !settings.pickupEnabled) setDelivery("courier");
  }, [settings, delivery]);

  useEffect(() => {
    if (!filled.current) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ name, phone, address, delivery }));
    } catch {
      // e'tiborsiz
    }
  }, [name, phone, address, delivery]);

  useEffect(() => {
    if (!done.current && catalog && cart.valid.length === 0) {
      markReplace();
      router.replace("/cart");
    }
  }, [catalog, cart.valid.length, router]);

  if (!settings || !cart.valid.length) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (!inTelegram()) {
    return (
      <EmptyState
        icon={<Smartphone className="size-9" strokeWidth={1.5} />}
        title={t.common.openInTelegram}
        text={t.checkout.telegramOnly}
        action={
          catalog?.bot.username ? (
            <Button onClick={() => window.open(`https://t.me/${catalog.bot.username}`, "_blank")}>{t.common.toBot}</Button>
          ) : undefined
        }
      />
    );
  }

  const promoDiscount = promo
    ? promo.kind === "percent"
      ? Math.floor((cart.subtotal * Math.min(100, promo.value)) / 100)
      : Math.min(promo.value, cart.subtotal)
    : 0;
  const deliveryFee = computeDelivery(settings, delivery, cart.subtotal - promoDiscount);
  const total = cart.subtotal - promoDiscount + deliveryFee;
  const belowMin = settings.minOrder > 0 && cart.subtotal < settings.minOrder;

  const validate = () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = t.checkout.errName;
    if (!normalizePhone(phone) || phone.replace(/\D/g, "").length < 12) e.phone = t.checkout.errPhone;
    if (delivery === "courier" && !address.trim() && !location) e.address = t.checkout.errAddress;
    setErrors(e);
    if (Object.keys(e).length) {
      haptic.error();
      const first = Object.keys(e)[0];
      document.getElementById(`f-${first}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return false;
    }
    return true;
  };

  const submit = async () => {
    if (submitting) return;
    if (belowMin) {
      toast.error(t.checkout.minOrder(formatMoney(settings.minOrder)));
      return;
    }
    if (!validate()) return;
    setSubmitting(true);
    try {
      await requestWriteAccess();
      const res = await api<{ order: Order }>("/api/orders", {
        body: {
          items: cart.valid.map((l) => ({ variantId: l.item.variantId, qty: l.qty })),
          name: name.trim(),
          phone,
          deliveryType: delivery,
          address: delivery === "courier" ? address.trim() || null : null,
          location: delivery === "courier" ? location : null,
          comment: comment.trim() || null,
          promoCode: promo?.code ?? null,
        },
      });
      done.current = true;
      haptic.success();
      clear();
      useCatalog.getState().markDirty();
      useCatalog.getState().load({ fresh: true });
      useSession.getState().load();
      markReplace();
      router.replace(`/orders/${res.order.id}?new=1`);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "CONFLICT") useCatalog.getState().load({ fresh: true });
      if (err instanceof ApiClientError && err.key?.startsWith("promo")) useCart.getState().setPromo(null);
      toast.error(errorMessage(err));
      setSubmitting(false);
    }
  };

  const options = [
    ...(settings.courierEnabled
      ? [{ value: "courier" as const, label: <span className="flex items-center gap-1.5"><Truck className="size-4" />{t.checkout.delivery}</span> }]
      : []),
    ...(settings.pickupEnabled
      ? [{ value: "pickup" as const, label: <span className="flex items-center gap-1.5"><Store className="size-4" />{t.checkout.pickup}</span> }]
      : []),
  ];

  return (
    <main className="page mx-auto max-w-[640px] pb-6">
      <h1 className="px-4 pt-4 pb-4 text-[26px] font-extrabold tracking-[-0.02em]">{t.checkout.title}</h1>

      <section className="space-y-3 px-4">
        <h2 className="text-[17px] font-bold">{t.checkout.recipient}</h2>
        <Field label={t.checkout.fullName} error={errors.name}>
          <Input
            id="f-name"
            value={name}
            autoComplete="name"
            invalid={!!errors.name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.checkout.namePlaceholder}
          />
        </Field>
        <Field
          label={t.checkout.phone}
          error={errors.phone}
          right={
            <button
              type="button"
              className="flex items-center gap-1 text-[13px] font-semibold text-text"
              onClick={async () => {
                const p = await requestPhone();
                if (p) {
                  setPhone(p.startsWith("+") ? p : `+${p}`);
                  setErrors((e) => ({ ...e, phone: "" }));
                  haptic.success();
                }
              }}
            >
              <Smartphone className="size-3.5" />
              {t.checkout.myPhone}
            </button>
          }
        >
          <div id="f-phone">
            <PhoneInput value={phone} onChange={setPhone} invalid={!!errors.phone} />
          </div>
        </Field>
      </section>

      <section className="mt-7 space-y-3 px-4">
        <h2 className="text-[17px] font-bold">{t.checkout.method}</h2>
        {options.length > 1 && <Segmented value={delivery} onChange={setDelivery} options={options} />}
        {delivery === "courier" ? (
          <div className="space-y-3 animate-fade-in">
            <Field label={t.checkout.address} error={errors.address} hint={st(settings, "deliveryNote")}>
              <Textarea
                id="f-address"
                value={address}
                invalid={!!errors.address}
                rows={2}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={t.checkout.addressPlaceholder}
              />
            </Field>
            <button
              type="button"
              disabled={locating}
              onClick={async () => {
                setLocating(true);
                const res = await getLocation();
                setLocating(false);
                if ("error" in res) toast.error(t.location[res.error]);
                else {
                  setLocation(res);
                  setErrors((e) => ({ ...e, address: "" }));
                  haptic.success();
                }
              }}
              className={`pressable flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold ${location ? "bg-[color-mix(in_srgb,var(--success)_12%,transparent)] text-success" : "bg-bg2"}`}
            >
              {locating ? (
                <Spinner className="size-5" />
              ) : location ? (
                <CircleCheck className="size-5" />
              ) : (
                <LocateFixed className="size-5" />
              )}
              {location ? t.checkout.locationAdded : t.checkout.sendLocation}
            </button>
          </div>
        ) : (
          <div className="flex gap-3 rounded-2xl bg-bg2 p-4 animate-fade-in">
            <MapPin className="mt-0.5 size-5 shrink-0" />
            <div className="text-[14px] leading-snug">
              <div className="font-semibold">{settings.pickupAddress || st(settings, "address") || t.checkout.storeAddress}</div>
              {settings.workingHours && (
                <div className="mt-0.5 text-muted">{t.checkout.workingHours(st(settings, "workingHours"))}</div>
              )}
              {settings.pickupNote && <div className="mt-0.5 text-muted">{st(settings, "pickupNote")}</div>}
              {settings.mapUrl && (
                <a href={settings.mapUrl} target="_blank" rel="noreferrer" className="mt-1.5 inline-block font-semibold underline">
                  {t.checkout.openMap}
                </a>
              )}
            </div>
          </div>
        )}
      </section>

      <section className="mt-7 space-y-3 px-4">
        <h2 className="text-[17px] font-bold">{t.checkout.paymentMethod}</h2>
        <div className="flex gap-3 rounded-2xl border-2 border-text p-4">
          <CreditCard className="mt-0.5 size-5 shrink-0" />
          <div className="text-[14px] leading-snug">
            <div className="font-semibold">{t.checkout.cardTransfer}</div>
            <div className="mt-0.5 text-muted">{t.checkout.cardTransferText}</div>
          </div>
        </div>
        <Field label={t.checkout.comment}>
          <Textarea
            value={comment}
            rows={2}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t.checkout.commentPlaceholder}
          />
        </Field>
      </section>

      <section className="mt-7 px-4">
        <h2 className="mb-3 text-[17px] font-bold">{t.checkout.yourOrder}</h2>
        <div className="rounded-2xl bg-bg2 p-4">
          <div className="scrollbar-none -mx-1 mb-3 flex gap-2 overflow-x-auto px-1">
            {cart.valid.map((l) => (
              <div key={l.item.variantId} className="relative w-14 shrink-0">
                <Img image={l.product?.images[0]} thumb aspect="3/4" rounded="rounded-lg" />
                {l.qty > 1 && (
                  <span className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-accent-fg">
                    {l.qty}
                  </span>
                )}
              </div>
            ))}
          </div>
          <Row label={t.cart.itemsRow(cart.count)} value={formatMoney(cart.subtotal)} />
          {promoDiscount > 0 && (
            <Row label={t.cart.promoRow(promo?.code ?? "")} value={<span className="text-success">−{formatMoney(promoDiscount)}</span>} />
          )}
          {delivery === "courier" && (
            <Row
              label={t.cart.deliveryRow}
              value={deliveryFee > 0 ? formatMoney(deliveryFee) : <span className="text-success">{t.common.free}</span>}
            />
          )}
          <div className="my-2 border-t border-line" />
          <Row label={t.cart.total} value={formatMoney(total)} strong />
          {belowMin && (
            <p className="mt-2 text-[13px] text-danger">{t.checkout.minOrder(formatMoney(settings.minOrder))}</p>
          )}
        </div>
        <p className="mt-3 px-1 text-[12.5px] leading-snug text-faint">
          {t.checkout.agree}
        </p>
      </section>

      <MainButton text={t.checkout.placeOrder(formatMoney(total))} onClick={submit} loading={submitting} disabled={belowMin} />
    </main>
  );
}
