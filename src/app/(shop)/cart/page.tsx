"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ShoppingBag, TicketPercent, Trash2, Truck, X } from "lucide-react";
import { isSoldOut } from "@/lib/shared";
import { Rich, useT } from "@/lib/client/lang";
import type { PromoCheck } from "@/lib/types";
import { useCartLines } from "@/lib/client/cart";
import { toast, useCart, useCatalogView } from "@/lib/client/store";
import { api, errorMessage } from "@/lib/client/api";
import { confirmDialog, haptic, inTelegram } from "@/lib/client/tg";
import { ProductRail } from "@/components/shop/ProductCard";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { Img } from "@/components/ui/Img";
import { EmptyState, Row, Stepper } from "@/components/ui/misc";

export default function CartPage() {
  const router = useRouter();
  const cart = useCartLines();
  const { products } = useCatalogView();
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const clear = useCart((s) => s.clear);
  const promo = useCart((s) => s.promo);
  const setPromo = useCart((s) => s.setPromo);
  const [code, setCode] = useState("");
  const [promoOpen, setPromoOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const { t, money, title, color } = useT();
  const formatMoney = money;

  const recommendations = useMemo(() => {
    const inCart = new Set(cart.lines.map((l) => l.item.productId));
    return products
      .filter((p) => !inCart.has(p.id) && !isSoldOut(p))
      .sort((a, b) => b.soldCount - a.soldCount)
      .slice(0, 10);
  }, [products, cart.lines]);

  const applyPromo = async () => {
    if (!code.trim()) return;
    if (!inTelegram()) {
      toast.error(t.cart.promoTelegramOnly);
      return;
    }
    setChecking(true);
    try {
      const res = await api<PromoCheck>("/api/promo", { body: { code: code.trim(), subtotal: cart.subtotal } });
      setPromo(res);
      haptic.success();
      toast.success(t.cart.promoApplied(formatMoney(res.discount)));
      setPromoOpen(false);
      setCode("");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setChecking(false);
    }
  };

  if (!cart.lines.length) {
    return (
      <main className="page">
        <h1 className="px-4 pt-4 text-[26px] font-extrabold tracking-[-0.02em]">{t.cart.title}</h1>
        <EmptyState
          icon={<ShoppingBag className="size-9" strokeWidth={1.5} />}
          title={t.cart.emptyTitle}
          text={t.cart.emptyText}
          action={<Button onClick={() => router.push("/")}>{t.cart.startShopping}</Button>}
        />
        {recommendations.length > 0 && (
          <section>
            <h2 className="mb-3 px-4 text-[19px] font-bold">{t.cart.youMayLike}</h2>
            <ProductRail products={recommendations} />
          </section>
        )}
      </main>
    );
  }

  // Promokod chegirmasi savat o'zgarsa qayta hisoblanadi (serverda yakuniy tekshiriladi)
  const promoDiscount = promo
    ? promo.kind === "percent"
      ? Math.floor((cart.subtotal * Math.min(100, promo.value)) / 100)
      : Math.min(promo.value, cart.subtotal)
    : 0;
  const total = cart.subtotal - promoDiscount;

  return (
    <main className="page">
      <div className="flex items-end justify-between px-4 pt-4 pb-2">
        <div>
          <h1 className="text-[26px] font-extrabold tracking-[-0.02em]">{t.cart.title}</h1>
          <p className="text-[14px] text-muted">{t.common.items(cart.count)}</p>
        </div>
        <button
          type="button"
          onClick={async () => {
            if (await confirmDialog(t.cart.clearConfirm)) clear();
          }}
          className="pressable flex items-center gap-1 pb-1 text-[14px] font-medium text-muted"
        >
          <Trash2 className="size-4" />
          {t.common.clear}
        </button>
      </div>

      {cart.freeFrom > 0 && cart.courierFee > 0 && cart.leftForFree > 0 && (
        <div className="mx-4 mt-2 rounded-2xl bg-bg2 p-3.5">
          <div className="flex items-center gap-2 text-[13.5px]">
            <Truck className="size-[18px] shrink-0" />
            <span>
              <Rich text={t.cart.leftForFree} values={{ amount: <b>{formatMoney(cart.leftForFree)}</b> }} />
            </span>
          </div>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-success transition-all duration-500"
              style={{ width: `${Math.min(100, ((cart.freeFrom - cart.leftForFree) / cart.freeFrom) * 100)}%` }}
            />
          </div>
        </div>
      )}
      {cart.freeFrom > 0 && cart.leftForFree === 0 && (
        <div className="mx-4 mt-2 flex items-center gap-2 rounded-2xl bg-[color-mix(in_srgb,var(--success)_12%,transparent)] p-3.5 text-[13.5px] font-medium text-success">
          <Truck className="size-[18px]" /> {t.cart.freeDelivery}
        </div>
      )}

      <ul className="mt-2">
        {cart.lines.map((l) => {
          const p = l.product;
          return (
            <li key={l.item.variantId} className="flex gap-3 border-b border-line px-4 py-3.5 last:border-b-0">
              <Link href={p ? `/product/${p.id}` : "#"} className="w-[84px] shrink-0">
                <Img image={p?.images[0]} thumb aspect="3/4" rounded="rounded-xl" className={!l.available ? "opacity-50" : ""} />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-2">
                  <Link href={p ? `/product/${p.id}` : "#"} className="line-clamp-2 text-[14.5px] leading-snug font-medium">
                    {p ? title(p) : t.cart.unavailable}
                  </Link>
                  <button
                    type="button"
                    aria-label={t.common.remove}
                    onClick={() => remove(l.item.variantId)}
                    className="pressable -mt-1 -mr-1 flex size-8 shrink-0 items-center justify-center rounded-full text-faint"
                  >
                    <X className="size-[18px]" />
                  </button>
                </div>
                <div className="mt-0.5 text-[13px] text-muted">
                  {[l.variant?.size ? t.cart.size(l.variant.size) : null, p?.colorName ? color(p.colorName) : null]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
                {!l.available ? (
                  <div className="mt-1 text-[13px] font-semibold text-danger">{t.cart.soldOutRemove}</div>
                ) : l.limited ? (
                  <div className="mt-1 text-[13px] font-semibold text-warning">{t.cart.onlyLeft(l.variant?.stock ?? 0)}</div>
                ) : null}
                <div className="mt-auto flex items-end justify-between gap-2 pt-2">
                  <div>
                    <div className="text-[16px] font-bold tabular">{formatMoney(l.lineTotal || (p?.price ?? 0) * l.qty)}</div>
                    {l.qty > 1 && p && <div className="text-[12px] text-faint tabular">{formatMoney(p.price)} {t.cart.perPiece}</div>}
                  </div>
                  {l.available && (
                    <Stepper
                      size="sm"
                      value={l.qty}
                      min={1}
                      max={Math.min(99, l.variant?.stock ?? 1)}
                      onChange={(v) => setQty(l.item.variantId, v)}
                    />
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mx-4 mt-3">
        {promo ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-[color-mix(in_srgb,var(--success)_12%,transparent)] px-4 py-3">
            <div className="flex items-center gap-2.5 text-success">
              <TicketPercent className="size-5" />
              <div>
                <div className="text-[14px] font-bold">{promo.code}</div>
                <div className="text-[12.5px]">
                  {promo.kind === "percent" ? t.cart.promoPercent(promo.value) : t.cart.promoFixed(formatMoney(promo.value))}
                </div>
              </div>
            </div>
            <button type="button" onClick={() => setPromo(null)} className="text-[13px] font-semibold text-muted">
              {t.common.cancel}
            </button>
          </div>
        ) : promoOpen ? (
          <div className="flex gap-2 animate-fade-in">
            <Input
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder={t.cart.promoPlaceholder}
              className="uppercase"
              onKeyDown={(e) => e.key === "Enter" && applyPromo()}
            />
            <Button className="h-12" loading={checking} onClick={applyPromo}>
              {t.cart.apply}
            </Button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setPromoOpen(true)}
            className="pressable flex h-12 w-full items-center gap-2.5 rounded-2xl bg-bg2 px-4 text-[15px] font-medium"
          >
            <TicketPercent className="size-5" />
            {t.cart.promoQuestion}
          </button>
        )}
      </div>

      <div className="mx-4 mt-3 rounded-2xl bg-bg2 px-4 py-3">
        <Row label={t.cart.itemsRow(cart.count)} value={formatMoney(cart.subtotal)} />
        {cart.savings > 0 && <Row label={t.cart.discounts} value={<span className="text-sale">−{formatMoney(cart.savings)}</span>} />}
        {promoDiscount > 0 && (
          <Row label={t.cart.promoRow(promo?.code ?? "")} value={<span className="text-success">−{formatMoney(promoDiscount)}</span>} />
        )}
        <Row label={t.cart.deliveryRow} value={<span className="text-muted">{t.cart.nextStep}</span>} />
        <div className="my-2 border-t border-line" />
        <Row label={t.cart.total} value={formatMoney(total)} strong />
      </div>

      {recommendations.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 px-4 text-[19px] font-bold">{t.cart.alsoLook}</h2>
          <ProductRail products={recommendations} />
        </section>
      )}

      <div className="h-24" />
      <div
        className="fixed inset-x-0 z-30 border-t border-line bg-bg/95 px-4 py-3 backdrop-blur-xl"
        style={{ bottom: "calc(var(--tabbar-h) + var(--safe-bottom))" }}
      >
        <div className="mx-auto flex max-w-[640px] items-center gap-4">
          <div className="min-w-0">
            <div className="text-[12.5px] text-muted">{t.cart.total}</div>
            <div className="text-[19px] leading-tight font-extrabold tabular">{formatMoney(total)}</div>
          </div>
          <Button
            size="lg"
            className="flex-1"
            disabled={!cart.valid.length}
            onClick={() => {
              if (cart.lines.some((l) => !l.available)) {
                toast.error(t.cart.removeSoldOut);
                return;
              }
              for (const l of cart.lines) if (l.limited && l.variant) setQty(l.item.variantId, l.variant.stock);
              haptic.medium();
              router.push("/checkout");
            }}
          >
            {t.cart.checkout}
          </Button>
        </div>
      </div>
    </main>
  );
}
