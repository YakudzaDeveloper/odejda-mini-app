"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, CreditCard, PackageX, Ruler, Share2, Star, Store, Truck } from "lucide-react";
import { discountPercent, isSoldOut } from "@/lib/shared";
import { useT } from "@/lib/client/lang";
import { useCart, useCatalog, useCatalogView } from "@/lib/client/store";
import { haptic, inTelegram, shareLink } from "@/lib/client/tg";
import { toast } from "@/lib/client/store";
import { goBack } from "@/components/telegram/AppRoot";
import { MainButton } from "@/components/telegram/MainButton";
import { Gallery } from "@/components/shop/Gallery";
import { FavButton, ProductBadges, ProductRail } from "@/components/shop/ProductCard";
import { ReviewsBlock } from "@/components/shop/Reviews";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { Badge, EmptyState, Price, Skeleton } from "@/components/ui/misc";

export default function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const productId = Number(id);
  const { catalog, products, productById, categoryById } = useCatalogView();
  const status = useCatalog((s) => s.status);
  const product = productById.get(productId);
  const settings = catalog?.settings;
  const cartItems = useCart((s) => s.items);
  const addToCart = useCart((s) => s.add);

  const [size, setSize] = useState<number | null>(null);
  const [shake, setShake] = useState(0);
  const [guideOpen, setGuideOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const sizesRef = useRef<HTMLDivElement>(null);
  const { t, money: formatMoney, title, desc, cat, color, st } = useT();

  const variants = useMemo(() => product?.variants ?? [], [product]);
  const hasSizes = variants.length > 1 || (variants.length === 1 && variants[0].size !== "");

  useEffect(() => {
    setSize(null);
    setExpanded(false);
    window.scrollTo({ top: 0 });
  }, [productId]);

  useEffect(() => {
    if (!hasSizes && variants[0] && variants[0].stock > 0) setSize(variants[0].id);
    else if (variants.length === 1 && variants[0].stock > 0) setSize(variants[0].id);
  }, [hasSizes, variants]);

  const siblings = useMemo(() => {
    if (!product) return [];
    const gid = product.groupId ?? product.id;
    const list = products.filter((p) => (p.groupId ?? p.id) === gid);
    return list.length > 1 ? list.sort((a, b) => a.id - b.id) : [];
  }, [product, products]);

  const similar = useMemo(() => {
    if (!product) return [];
    const gid = product.groupId ?? product.id;
    return products
      .filter((p) => p.id !== product.id && (p.groupId ?? p.id) !== gid && p.categoryId === product.categoryId && !isSoldOut(p))
      .slice(0, 10);
  }, [product, products]);

  if (!product) {
    if (!catalog && status !== "error") {
      return (
        <main>
          <Skeleton className="aspect-[3/4] w-full rounded-none" />
          <div className="space-y-3 p-4">
            <Skeleton className="h-7 w-1/3 rounded-lg" />
            <Skeleton className="h-5 w-2/3 rounded-lg" />
            <Skeleton className="h-11 w-full" />
          </div>
        </main>
      );
    }
    return (
      <EmptyState
        icon={<PackageX className="size-9" strokeWidth={1.5} />}
        title={t.product.notFoundTitle}
        text={t.product.notFoundText}
        action={<Button onClick={() => router.replace("/")}>{t.product.toHome}</Button>}
      />
    );
  }

  const soldOut = isSoldOut(product);
  const selected = variants.find((v) => v.id === size) ?? null;
  const inCart = selected ? cartItems.find((i) => i.variantId === selected.id) : null;
  const cartCount = cartItems.reduce((s, i) => s + i.qty, 0);
  const off = discountPercent(product.price, product.oldPrice);
  const lowThreshold = settings?.lowStockThreshold ?? 3;
  const category = product.categoryId ? categoryById.get(product.categoryId) : null;
  const description = desc(product);
  const longDesc = description.length > 220;

  const add = () => {
    if (soldOut) return;
    if (!selected) {
      haptic.error();
      setShake((s) => s + 1);
      sizesRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      toast.show(t.product.chooseSizeFirst);
      return;
    }
    if (inCart) {
      router.push("/cart");
      return;
    }
    addToCart(product.id, selected.id);
    toast.success(t.product.added, { action: { label: t.product.toCartShort, onClick: () => router.push("/cart") } });
  };

  const share = () => {
    const username = catalog?.bot.username;
    const url = username
      ? catalog?.bot.hasMainWebApp
        ? `https://t.me/${username}?startapp=p_${product.id}`
        : `https://t.me/${username}?start=p_${product.id}`
      : window.location.href;
    shareLink(url, `${title(product)} — ${formatMoney(product.price)}`);
  };

  const mainText = soldOut
    ? t.product.soldOutBtn
    : inCart
      ? t.product.goToCart(cartCount)
      : t.product.addToCart(formatMoney(product.price));

  return (
    <main className="page pb-6">
      <Gallery images={product.images} alt={title(product)}>
        <ProductBadges product={product} />
        <div className="absolute top-3 right-3 flex flex-col gap-2">
          <FavButton productId={product.id} />
          <button
            type="button"
            aria-label={t.product.share}
            onClick={share}
            className="pressable flex size-9 items-center justify-center rounded-full bg-white/85 text-[#111] shadow-[0_2px_8px_rgba(0,0,0,0.08)] backdrop-blur"
          >
            <Share2 className="size-[17px]" />
          </button>
        </div>
        {!inTelegram() && (
          <button
            type="button"
            aria-label={t.common.back}
            onClick={goBack}
            className="pressable absolute bottom-3 left-3 flex size-9 items-center justify-center rounded-full bg-white/85 text-[#111] backdrop-blur"
          >
            <ArrowLeft className="size-[18px]" />
          </button>
        )}
      </Gallery>

      <div className="space-y-6 pt-4">
        <section className="px-4">
          <div className="flex items-start justify-between gap-3">
            <Price value={product.price} old={product.oldPrice} size="lg" />
            {off > 0 && <Badge tone="sale">−{off}%</Badge>}
          </div>
          <h1 className="mt-1.5 text-[18px] leading-snug font-semibold">{title(product)}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
            {product.ratingCount > 0 && (
              <button
                type="button"
                className="flex items-center gap-1"
                onClick={() => document.getElementById("reviews")?.scrollIntoView({ behavior: "smooth" })}
              >
                <Star className="size-4 text-[#f5a524]" fill="currentColor" strokeWidth={0} />
                <b className="text-text">{product.ratingAvg.toFixed(1)}</b>· {t.product.reviewsCount(product.ratingCount)}
              </button>
            )}
            {product.soldCount > 0 && <span>{t.product.sold(product.soldCount)}</span>}
            {category && <span>{cat(category)}</span>}
          </div>
        </section>

        {siblings.length > 0 && (
          <section className="px-4">
            <div className="mb-2.5 text-[15px]">
              <span className="text-muted">{t.product.color}: </span>
              <b>{product.colorName ? color(product.colorName) : "—"}</b>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {siblings.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={s.colorName ? color(s.colorName) : title(s)}
                  onClick={() => {
                    if (s.id === product.id) return;
                    haptic.select();
                    router.replace(`/product/${s.id}`, { scroll: false });
                  }}
                  className={`pressable rounded-full p-[3px] ring-2 transition-all ${s.id === product.id ? "ring-text" : "ring-transparent"}`}
                >
                  <span
                    className="block size-9 rounded-full border border-black/10"
                    style={{ background: s.colorHex ?? "#ccc" }}
                  />
                </button>
              ))}
            </div>
          </section>
        )}

        {hasSizes && (
          <section ref={sizesRef} className="px-4">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-[15px]">
                <span className="text-muted">{t.product.size}: </span>
                <b>{selected?.size || t.product.choose}</b>
              </span>
              {settings?.sizeGuide && (
                <button
                  type="button"
                  onClick={() => setGuideOpen(true)}
                  className="flex items-center gap-1 text-[14px] font-medium text-muted"
                >
                  <Ruler className="size-4" />
                  {t.product.sizeGuide}
                </button>
              )}
            </div>
            <div key={shake} className={`flex flex-wrap gap-2 ${shake ? "animate-shake" : ""}`}>
              {variants.map((v) => {
                const out = v.stock <= 0;
                const active = v.id === size;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={out}
                    onClick={() => {
                      haptic.select();
                      setSize(active ? null : v.id);
                    }}
                    className={`pressable relative h-11 min-w-[52px] rounded-xl px-3.5 text-[15px] font-semibold transition-colors ${
                      active ? "bg-accent text-accent-fg" : out ? "bg-bg2 text-faint line-through" : "bg-bg2 text-text"
                    }`}
                  >
                    {v.size || t.product.oneSize}
                  </button>
                );
              })}
            </div>
            {selected && selected.stock > 0 && selected.stock <= lowThreshold && (
              <p className="mt-2.5 text-[13px] font-medium text-warning">{t.product.onlyLeft(selected.stock)}</p>
            )}
          </section>
        )}

        {!hasSizes && !soldOut && variants[0] && variants[0].stock <= lowThreshold && (
          <p className="px-4 text-[13px] font-medium text-warning">{t.product.onlyLeft(variants[0].stock)}</p>
        )}

        <section className="mx-4 divide-y divide-line rounded-2xl bg-bg2">
          {settings?.courierEnabled && (
            <div className="flex gap-3 p-4">
              <Truck className="mt-0.5 size-5 shrink-0" />
              <div className="text-[14px] leading-snug">
                <div className="font-semibold">
                  {t.product.deliveryTitle(settings.deliveryFee > 0 ? formatMoney(settings.deliveryFee) : t.product.deliveryFree)}
                </div>
                <div className="text-muted">
                  {settings.freeDeliveryFrom > 0 && settings.deliveryFee > 0
                    ? `${t.product.freeFrom(formatMoney(settings.freeDeliveryFrom))} `
                    : ""}
                  {st(settings, "deliveryNote")}
                </div>
              </div>
            </div>
          )}
          {settings?.pickupEnabled && (
            <div className="flex gap-3 p-4">
              <Store className="mt-0.5 size-5 shrink-0" />
              <div className="text-[14px] leading-snug">
                <div className="font-semibold">{t.product.pickupTitle}</div>
                <div className="text-muted">{settings.pickupAddress || st(settings, "address") || t.product.pickupDefault}</div>
              </div>
            </div>
          )}
          <div className="flex gap-3 p-4">
            <CreditCard className="mt-0.5 size-5 shrink-0" />
            <div className="text-[14px] leading-snug">
              <div className="font-semibold">{t.product.paymentTitle}</div>
              <div className="text-muted">{t.product.paymentText}</div>
            </div>
          </div>
        </section>

        {description && (
          <section className="px-4">
            <h2 className="mb-2 text-[19px] font-bold">{t.product.description}</h2>
            <p
              className={`text-[15px] leading-relaxed whitespace-pre-line text-text/90 ${!expanded && longDesc ? "line-clamp-[6]" : ""}`}
              style={!expanded && longDesc ? { display: "-webkit-box", WebkitLineClamp: 6, WebkitBoxOrient: "vertical", overflow: "hidden" } : undefined}
            >
              {description}
            </p>
            {longDesc && (
              <button type="button" onClick={() => setExpanded(!expanded)} className="mt-1.5 text-[14px] font-semibold">
                {expanded ? t.product.readLess : t.product.readMore}
              </button>
            )}
          </section>
        )}

        <ReviewsBlock productId={product.id} avg={product.ratingAvg} count={product.ratingCount} />

        {similar.length > 0 && (
          <section>
            <h2 className="mb-3 px-4 text-[19px] font-bold">{t.product.similar}</h2>
            <ProductRail products={similar} />
          </section>
        )}
      </div>

      <Sheet open={guideOpen} onClose={() => setGuideOpen(false)} title={t.product.sizeGuide}>
        <pre className="font-sans text-[15px] leading-relaxed whitespace-pre-wrap">{st(settings, "sizeGuide")}</pre>
      </Sheet>

      <MainButton text={mainText} onClick={add} disabled={soldOut} />
    </main>
  );
}
