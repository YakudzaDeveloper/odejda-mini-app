"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Heart, Star } from "lucide-react";
import type { Product } from "@/lib/types";
import { discountPercent, isSoldOut } from "@/lib/shared";
import { useFavorites } from "@/lib/client/store";
import { Img } from "@/components/ui/Img";
import { Price, Skeleton } from "@/components/ui/misc";
import { useT } from "@/lib/client/lang";

export function FavButton({ productId, className = "" }: { productId: number; className?: string }) {
  const fav = useFavorites((s) => s.ids.includes(productId));
  const toggle = useFavorites((s) => s.toggle);
  const [burst, setBurst] = useState(0);
  const { t } = useT();
  return (
    <button
      type="button"
      aria-label={fav ? t.product.favRemove : t.product.favAdd}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (toggle(productId)) setBurst((b) => b + 1);
      }}
      className={`pressable flex size-9 items-center justify-center rounded-full bg-white/85 text-[#111] shadow-[0_2px_8px_rgba(0,0,0,0.08)] backdrop-blur ${className}`}
    >
      <Heart
        key={burst}
        className={`size-[18px] ${fav ? "animate-pop text-sale" : ""}`}
        fill={fav ? "currentColor" : "none"}
        strokeWidth={2}
      />
    </button>
  );
}

export function ProductBadges({ product }: { product: Product }) {
  const off = discountPercent(product.price, product.oldPrice);
  const { t } = useT();
  return (
    <div className="absolute top-2 left-2 flex flex-col items-start gap-1">
      {off > 0 && <span className="rounded-lg bg-sale px-1.5 py-[3px] text-[11px] leading-none font-bold text-white">−{off}%</span>}
      {product.tags.includes("new") && (
        <span className="rounded-lg bg-white/90 px-1.5 py-[3px] text-[11px] leading-none font-bold text-[#111]">{t.common.isNew}</span>
      )}
      {product.tags.includes("hit") && (
        <span className="rounded-lg bg-[#111]/85 px-1.5 py-[3px] text-[11px] leading-none font-bold text-white">{t.common.hit}</span>
      )}
      {product.isDemo && (
        <span className="rounded-lg bg-[#f5a524] px-1.5 py-[3px] text-[11px] leading-none font-bold text-[#111]">{t.common.demo}</span>
      )}
    </div>
  );
}

export function ProductCard({ product, priority, className = "" }: { product: Product; priority?: boolean; className?: string }) {
  const soldOut = isSoldOut(product);
  const { t, title, color } = useT();
  return (
    <Link href={`/product/${product.id}`} className={`group block pressable ${className}`}>
      <div className="relative">
        <Img image={product.images[0]} thumb alt={title(product)} priority={priority} className={soldOut ? "opacity-60" : ""} />
        <ProductBadges product={product} />
        <FavButton productId={product.id} className="absolute top-2 right-2" />
        {soldOut && (
          <span className="absolute inset-x-2 bottom-2 rounded-xl bg-black/65 py-1.5 text-center text-[12px] font-semibold text-white backdrop-blur">
            {t.common.soldOut}
          </span>
        )}
      </div>
      <div className="mt-2 px-0.5">
        <Price value={product.price} old={product.oldPrice} size="sm" />
        <h3 className="mt-0.5 line-clamp-2 text-[13.5px] leading-snug text-muted">
          {title(product)}
          {product.colorName ? `, ${color(product.colorName).toLowerCase()}` : ""}
        </h3>
        {product.ratingCount > 0 && (
          <div className="mt-1 flex items-center gap-1 text-[12px] text-muted">
            <Star className="size-3.5 text-[#f5a524]" fill="currentColor" strokeWidth={0} />
            <span className="font-semibold text-text">{product.ratingAvg.toFixed(1)}</span>
            <span>({product.ratingCount})</span>
          </div>
        )}
      </div>
    </Link>
  );
}

export function ProductCardSkeleton() {
  return (
    <div>
      <Skeleton className="aspect-[3/4] w-full" />
      <Skeleton className="mt-2 h-4 w-2/3 rounded-lg" />
      <Skeleton className="mt-1.5 h-3.5 w-full rounded-lg" />
    </div>
  );
}

/** 2 ustunli mahsulotlar to'ri — ko'p bo'lsa asta-sekin (scroll bo'yicha) ko'rsatiladi */
export function ProductGrid({ products, pageSize = 20 }: { products: Product[]; pageSize?: number }) {
  const [limit, setLimit] = useState(pageSize);
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setLimit(pageSize);
  }, [products, pageSize]);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setLimit((l) => l + pageSize);
      },
      { rootMargin: "600px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [pageSize, products.length]);
  return (
    <>
      <div className="grid grid-cols-2 gap-x-3 gap-y-5 px-4">
        {products.slice(0, limit).map((p, i) => (
          <ProductCard key={p.id} product={p} priority={i < 4} />
        ))}
      </div>
      {limit < products.length && <div ref={sentinel} className="h-10" />}
    </>
  );
}

export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-5 px-4">
      {Array.from({ length: count }, (_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** Gorizontal aylantiriladigan mahsulotlar qatori */
export function ProductRail({ products }: { products: Product[] }) {
  return (
    <div className="scrollbar-none snap-x-mandatory flex gap-3 overflow-x-auto px-4 pb-1" style={{ scrollPaddingLeft: 16 }}>
      {products.map((p) => (
        <div key={p.id} className="snap-start w-[42%] max-w-[180px] shrink-0">
          <ProductCard product={p} />
        </div>
      ))}
    </div>
  );
}
