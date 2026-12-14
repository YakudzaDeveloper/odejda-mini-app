"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { useToasts } from "@/lib/client/store";

export function Toaster() {
  const toasts = useToasts((s) => s.toasts);
  const dismiss = useToasts((s) => s.dismiss);
  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-[90] flex flex-col items-center gap-2 px-4"
      style={{ top: "calc(var(--content-top) + 10px)" }}
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex w-full max-w-[420px] items-center gap-3 rounded-2xl bg-[#1c1c1e]/95 px-4 py-3 text-[14px] text-white shadow-[0_10px_30px_rgba(0,0,0,0.25)] backdrop-blur animate-slide-up"
          onClick={() => dismiss(t.id)}
        >
          {t.tone === "success" && <CircleCheck className="size-5 shrink-0 text-[#4ade80]" />}
          {t.tone === "error" && <CircleAlert className="size-5 shrink-0 text-[#f87171]" />}
          <span className="flex-1 leading-snug">{t.text}</span>
          {t.action && (
            <button
              type="button"
              className="shrink-0 rounded-lg px-2 py-1 font-semibold text-white/90 underline-offset-2 active:opacity-70"
              onClick={(e) => {
                e.stopPropagation();
                t.action?.onClick();
                dismiss(t.id);
              }}
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
