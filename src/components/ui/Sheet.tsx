"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useT } from "@/lib/client/lang";

/** Pastdan chiqadigan oyna (bottom sheet). Pastga tortib yopish mumkin. */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  full,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  full?: boolean;
}) {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);
  const [drag, setDrag] = useState(0);
  const startY = useRef<number | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const { t } = useT();

  useEffect(() => {
    if (open) {
      setMounted(true);
      const id = requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)));
      return () => cancelAnimationFrame(id);
    }
    setVisible(false);
    const t = setTimeout(() => setMounted(false), 260);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!mounted || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true">
      <div
        className="absolute inset-0 transition-opacity duration-250"
        style={{ background: "var(--overlay)", opacity: visible ? 1 : 0 }}
        onClick={onClose}
      />
      <div
        ref={panel}
        className={`absolute inset-x-0 bottom-0 flex flex-col rounded-t-[22px] bg-bg shadow-[0_-8px_40px_rgba(0,0,0,0.18)] ${full ? "h-[92vh]" : "max-h-[88vh]"}`}
        style={{
          transform: visible ? `translateY(${drag}px)` : "translateY(100%)",
          transition: startY.current != null ? "none" : "transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1)",
          paddingBottom: "var(--safe-bottom)",
        }}
      >
        <div
          className="shrink-0 touch-none pt-2.5"
          onPointerDown={(e) => {
            startY.current = e.clientY;
            (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (startY.current == null) return;
            setDrag(Math.max(0, e.clientY - startY.current));
          }}
          onPointerUp={() => {
            const d = drag;
            startY.current = null;
            setDrag(0);
            if (d > 90) onClose();
          }}
          onPointerCancel={() => {
            startY.current = null;
            setDrag(0);
          }}
        >
          <div className="mx-auto h-[5px] w-10 rounded-full bg-line" />
          {title && (
            <div className="flex items-center justify-between gap-3 px-5 pt-3 pb-2">
              <h3 className="text-[18px] font-bold">{title}</h3>
              <button
                type="button"
                aria-label={t.common.close}
                onClick={onClose}
                className="pressable flex size-8 items-center justify-center rounded-full bg-bg2 text-muted"
              >
                <X className="size-[18px]" />
              </button>
            </div>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-4">{children}</div>
        {footer && <div className="shrink-0 border-t border-line px-5 pt-3 pb-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
