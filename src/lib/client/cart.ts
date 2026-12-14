"use client";

import { useMemo } from "react";
import { computeDelivery } from "@/lib/shared";
import type { Product, Variant } from "@/lib/types";
import { type CartItem, useCart, useCatalog, useCatalogView } from "./store";

export type CartLine = {
  item: CartItem;
  product: Product | null;
  variant: Variant | null;
  qty: number;
  available: boolean;
  limited: boolean;
  lineTotal: number;
};

export function useCartLines() {
  const items = useCart((s) => s.items);
  const promo = useCart((s) => s.promo);
  const { variantById } = useCatalogView();
  const settings = useCatalog((s) => s.catalog?.settings);

  return useMemo(() => {
    const lines: CartLine[] = items.map((item) => {
      const pv = variantById.get(item.variantId);
      if (!pv) return { item, product: null, variant: null, qty: item.qty, available: false, limited: false, lineTotal: 0 };
      const stock = Math.max(0, pv.variant.stock);
      const qty = Math.min(item.qty, stock);
      return {
        item,
        product: pv.product,
        variant: pv.variant,
        qty,
        available: stock > 0,
        limited: stock > 0 && item.qty > stock,
        lineTotal: qty * pv.product.price,
      };
    });
    const valid = lines.filter((l) => l.available && l.qty > 0);
    const count = valid.reduce((s, l) => s + l.qty, 0);
    const subtotal = valid.reduce((s, l) => s + l.lineTotal, 0);
    const oldSubtotal = valid.reduce((s, l) => s + l.qty * Math.max(l.product?.oldPrice ?? 0, l.product?.price ?? 0), 0);
    const promoDiscount = promo ? Math.min(promo.discount, subtotal) : 0;
    const freeFrom = settings?.freeDeliveryFrom ?? 0;
    const courierFee = settings ? computeDelivery(settings, "courier", subtotal - promoDiscount) : 0;
    return {
      lines,
      valid,
      count,
      subtotal,
      savings: Math.max(0, oldSubtotal - subtotal),
      promoDiscount,
      courierFee,
      freeFrom,
      leftForFree: freeFrom > 0 ? Math.max(0, freeFrom - (subtotal - promoDiscount)) : 0,
      hasProblems: lines.some((l) => !l.available || l.limited),
    };
  }, [items, promo, variantById, settings]);
}

export function useCartCount(): number {
  const items = useCart((s) => s.items);
  return items.reduce((s, i) => s + i.qty, 0);
}
