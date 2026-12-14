"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import type { ImageAsset } from "@/lib/types";
import { Img } from "@/components/ui/Img";
import { useT } from "@/lib/client/lang";

export function Gallery({ images, alt, children }: { images: ImageAsset[]; alt: string; children?: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);
  const list = images.length ? images : [null];
  const { t } = useT();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    ref.current?.scrollTo({ left: 0 });
    setIndex(0);
  }, [images]);

  return (
    <div className="relative">
      <div ref={ref} className="scrollbar-none snap-x-mandatory flex overflow-x-auto">
        {list.map((img, i) => (
          <button
            key={img?.url ?? i}
            type="button"
            className="snap-center w-full shrink-0"
            onClick={() => img && setViewer(i)}
            aria-label={t.product.zoom}
          >
            <Img image={img} alt={alt} aspect="3/4" rounded="rounded-none" priority={i === 0} />
          </button>
        ))}
      </div>
      {children}
      {list.length > 1 && (
        <>
          <div className="pointer-events-none absolute right-0 bottom-3 left-0 flex justify-center gap-1.5">
            {list.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full shadow-[0_0_4px_rgba(0,0,0,0.25)] transition-all duration-300 ${i === index ? "w-5 bg-white" : "w-1.5 bg-white/60"}`}
              />
            ))}
          </div>
          <span className="pointer-events-none absolute right-3 bottom-3 rounded-full bg-black/45 px-2 py-0.5 text-[12px] font-semibold text-white backdrop-blur tabular">
            {index + 1}/{list.length}
          </span>
        </>
      )}
      {viewer != null && <Viewer images={images} start={viewer} onClose={() => setViewer(null)} />}
    </div>
  );
}

function Viewer({ images, start, onClose }: { images: ImageAsset[]; start: number; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(start);
  const { t } = useT();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.scrollTo({ left: start * el.clientWidth });
    const onScroll = () => setI(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
    el.addEventListener("scroll", onScroll, { passive: true });
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      el.removeEventListener("scroll", onScroll);
      document.body.style.overflow = prev;
    };
  }, [start]);
  return createPortal(
    <div className="fixed inset-0 z-[80] bg-black animate-fade-in">
      <div ref={ref} className="scrollbar-none snap-x-mandatory flex h-full overflow-x-auto">
        {images.map((img) => (
          <div key={img.url} className="snap-center flex h-full w-full shrink-0 items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.url} alt="" className="max-h-full max-w-full object-contain" draggable={false} />
          </div>
        ))}
      </div>
      <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4" style={{ paddingTop: "calc(var(--content-top) + 12px)" }}>
        <span className="rounded-full bg-white/15 px-3 py-1 text-[13px] font-semibold text-white tabular">
          {i + 1} / {images.length}
        </span>
        <button
          type="button"
          aria-label={t.common.close}
          onClick={onClose}
          className="pressable flex size-10 items-center justify-center rounded-full bg-white/15 text-white"
        >
          <X className="size-5" />
        </button>
      </div>
    </div>,
    document.body,
  );
}
