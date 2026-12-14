"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Banner, Category } from "@/lib/types";
import { Img } from "@/components/ui/Img";
import { openExternal } from "@/lib/client/tg";
import { useT } from "@/lib/client/lang";

export function linkTarget(link: string | null): string | null {
  if (!link) return null;
  if (link.startsWith("category:")) return `/catalog?cat=${link.slice(9)}`;
  if (link.startsWith("product:")) return `/product/${link.slice(8)}`;
  return link;
}

export function BannerCarousel({ banners }: { banners: Banner[] }) {
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const touching = useRef(false);
  const { bannerTitle, bannerSub } = useT();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (banners.length < 2) return;
    const t = setInterval(() => {
      const el = ref.current;
      if (!el || touching.current || document.visibilityState !== "visible") return;
      const next = (Math.round(el.scrollLeft / el.clientWidth) + 1) % banners.length;
      el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    }, 5000);
    return () => clearInterval(t);
  }, [banners.length]);

  if (!banners.length) return null;
  return (
    <div className="relative">
      <div
        ref={ref}
        className="scrollbar-none snap-x-mandatory flex overflow-x-auto"
        onTouchStart={() => (touching.current = true)}
        onTouchEnd={() => setTimeout(() => (touching.current = false), 3000)}
      >
        {banners.map((b, i) => (
          <button
            key={b.id}
            type="button"
            className="snap-center w-full shrink-0 px-4 text-left"
            onClick={() => {
              const target = linkTarget(b.link);
              if (!target) return;
              if (target.startsWith("http")) openExternal(target);
              else router.push(target);
            }}
          >
            <div className="relative overflow-hidden rounded-[22px]">
              <Img image={b.image} aspect="2/1" rounded="rounded-[22px]" priority={i === 0} />
              {(b.title || b.subtitle) && (
                <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/55 via-black/10 to-transparent p-4">
                  {b.title && <div className="text-[21px] leading-tight font-bold text-white">{bannerTitle(b)}</div>}
                  {b.subtitle && <div className="mt-1 text-[14px] text-white/85">{bannerSub(b)}</div>}
                </div>
              )}
            </div>
          </button>
        ))}
      </div>
      {banners.length > 1 && (
        <div className="mt-2.5 flex justify-center gap-1.5">
          {banners.map((b, i) => (
            <span
              key={b.id}
              className={`h-1.5 rounded-full transition-all duration-300 ${i === index ? "w-5 bg-text" : "w-1.5 bg-line"}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function CategoryStrip({
  categories,
  coverFor,
  onSelect,
  activeId,
}: {
  categories: Category[];
  coverFor: (c: Category) => Category["image"];
  onSelect: (id: number | null) => void;
  activeId?: number | null;
}) {
  const { cat } = useT();
  return (
    <div className="scrollbar-none flex gap-3 overflow-x-auto px-4 pb-1">
      {categories.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => onSelect(c.id)}
          className="pressable flex w-[72px] shrink-0 flex-col items-center gap-1.5"
        >
          <span
            className={`block size-[68px] overflow-hidden rounded-[22px] ring-2 transition-all ${activeId === c.id ? "ring-text" : "ring-transparent"}`}
          >
            <Img image={coverFor(c)} thumb aspect="1/1" rounded="rounded-[22px]" />
          </span>
          <span className="line-clamp-2 text-center text-[12px] leading-tight font-medium">{cat(c)}</span>
        </button>
      ))}
    </div>
  );
}
