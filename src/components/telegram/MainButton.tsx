"use client";

import { useEffect, useId, useRef } from "react";
import { LoaderCircle } from "lucide-react";
import { cssVar } from "@/lib/client/theme";
import { inTelegram, tg } from "@/lib/client/tg";

type Params = {
  text: string;
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
};

type Entry = { id: string; params: Params };

// Bir vaqtda bir nechta sahifa MainButton so'rashi mumkin (Activity tufayli) — oxirgisi ko'rsatiladi
const stack: Entry[] = [];
let scheduled = false;
let lastApplied = "";
let handlerBound = false;

function globalHandler() {
  const top = stack[stack.length - 1];
  if (top && !top.params.disabled && !top.params.loading) top.params.onClick();
}

function apply() {
  scheduled = false;
  const w = tg();
  if (!w || !inTelegram()) return;
  const mb = w.MainButton;
  if (!handlerBound) {
    mb.onClick(globalHandler);
    handlerBound = true;
  }
  const top = stack[stack.length - 1];
  if (!top) {
    if (lastApplied !== "hidden") {
      mb.hideProgress();
      mb.hide();
      lastApplied = "hidden";
    }
    return;
  }
  const color = cssVar("accent") || "#0a0a0a";
  const textColor = cssVar("accent-fg") || "#ffffff";
  const key = JSON.stringify([top.params.text, top.params.disabled, top.params.loading, color, textColor]);
  if (key === lastApplied) return;
  lastApplied = key;
  mb.setParams({
    text: top.params.text,
    color: top.params.disabled ? cssVar("bg2") || color : color,
    text_color: top.params.disabled ? cssVar("faint") || textColor : textColor,
    is_active: !top.params.disabled,
    is_visible: true,
  });
  if (top.params.loading) mb.showProgress(false);
  else mb.hideProgress();
}

function schedule() {
  if (scheduled) return;
  scheduled = true;
  setTimeout(apply, 0);
}

if (typeof window !== "undefined") {
  window.addEventListener("odejda:theme", () => {
    lastApplied = "";
    schedule();
  });
}

/**
 * Telegram'ning pastdagi asosiy tugmasi. Telegram ichida tabiiy (native) tugma,
 * oddiy brauzerda esa sahifa pastida o'xshash tugma ko'rsatiladi.
 */
export function MainButton({ text, onClick, disabled, loading }: Params) {
  const id = useId();
  const entry = useRef<Entry>({ id, params: { text, onClick, disabled, loading } });
  entry.current.params = { text, onClick, disabled, loading };

  useEffect(() => {
    const e = entry.current;
    stack.push(e);
    schedule();
    return () => {
      const i = stack.indexOf(e);
      if (i >= 0) stack.splice(i, 1);
      schedule();
    };
  }, []);

  useEffect(() => {
    schedule();
  }, [text, disabled, loading]);

  if (inTelegram()) return null;

  return (
    <>
      <div className="h-[84px]" />
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 px-4 pt-3 backdrop-blur"
        style={{ paddingBottom: "calc(var(--safe-bottom) + 12px)" }}
      >
        <button
          type="button"
          disabled={disabled || loading}
          onClick={onClick}
          className="pressable flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-accent text-[16px] font-semibold text-accent-fg disabled:opacity-45"
        >
          {loading && <LoaderCircle className="size-5 animate-spin" />}
          {text}
        </button>
      </div>
    </>
  );
}
