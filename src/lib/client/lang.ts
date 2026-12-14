"use client";

import { Fragment, type ReactNode, createElement, useMemo } from "react";
import { create } from "zustand";
import {
  type Dict,
  type Lang,
  BASE_CONTENT_LANG,
  detectLang,
  fmtDate,
  fmtDateTime,
  fmtMoney,
  fmtNumber,
  fmtShortMoney,
  getDict,
  isLang,
  reasonText,
} from "@/lib/i18n";
import type { Banner, Category, Product, Settings, SettingsTextKey } from "@/lib/types";

const KEY = "odejda:lang";

type LangState = {
  lang: Lang;
  /** Foydalanuvchi tilni o'zi tanlaganmi (aks holda birinchi ochilishda tanlash oynasi chiqadi) */
  chosen: boolean;
  set: (lang: Lang, chosen?: boolean) => void;
};

function initial(): { lang: Lang; chosen: boolean } {
  if (typeof window === "undefined") return { lang: "uz", chosen: false };
  try {
    const saved = localStorage.getItem(KEY);
    if (isLang(saved)) return { lang: saved, chosen: true };
  } catch {
    // e'tiborsiz
  }
  const tgCode = window.Telegram?.WebApp?.initDataUnsafe?.user?.language_code;
  return { lang: detectLang(tgCode ?? navigator.language), chosen: false };
}

export const useLang = create<LangState>((set) => ({
  ...initial(),
  set: (lang, chosen = true) => {
    set({ lang, chosen });
    if (typeof document !== "undefined") document.documentElement.lang = lang;
    if (chosen) {
      try {
        localStorage.setItem(KEY, lang);
      } catch {
        // e'tiborsiz
      }
    }
  },
}));

/** Telegram ilovasi yuklangandan keyin (SDK tayyor) tilni qayta aniqlash */
export function initLang() {
  const st = useLang.getState();
  if (!st.chosen) useLang.setState(initial());
  document.documentElement.lang = useLang.getState().lang;
}

export function currentLang(): Lang {
  return useLang.getState().lang;
}

export type T = ReturnType<typeof makeT>;

function makeT(lang: Lang) {
  const t: Dict = getDict(lang);
  return {
    t,
    lang,
    money: (n: number) => fmtMoney(n, lang),
    num: (n: number) => fmtNumber(n, lang),
    shortMoney: (n: number) => fmtShortMoney(n, lang),
    date: (d: string | Date) => fmtDate(d, lang),
    dateTime: (d: string | Date) => fmtDateTime(d, lang),
    reason: (r: string | null | undefined) => reasonText(r, lang),
    color: (name: string | null | undefined) => (name ? (t.colors[colorKey(name)] ?? name) : ""),
    // Kontent tarjimalari (bo'sh bo'lsa — asosiy matn)
    title: (p: Pick<Product, "title" | "i18n">) => (lang !== BASE_CONTENT_LANG && p.i18n?.[lang]?.title?.trim()) || p.title,
    desc: (p: Pick<Product, "description" | "i18n">) =>
      (lang !== BASE_CONTENT_LANG && p.i18n?.[lang]?.description?.trim()) || p.description,
    cat: (c: Pick<Category, "name" | "i18n">) => (lang !== BASE_CONTENT_LANG && c.i18n?.[lang]?.name?.trim()) || c.name,
    bannerTitle: (b: Pick<Banner, "title" | "i18n">) => (lang !== BASE_CONTENT_LANG && b.i18n?.[lang]?.title?.trim()) || b.title,
    bannerSub: (b: Pick<Banner, "subtitle" | "i18n">) =>
      (lang !== BASE_CONTENT_LANG && b.i18n?.[lang]?.subtitle?.trim()) || b.subtitle,
    /** Sozlamalardagi matn: tarjima → standart qiymat bo'lsa tarjima qilingan standart → asl matn */
    st: (s: Settings | null | undefined, key: SettingsTextKey): string => {
      if (!s) return "";
      const own = lang !== BASE_CONTENT_LANG ? s.i18n?.[lang]?.[key]?.trim() : "";
      if (own) return own;
      const base = s[key] ?? "";
      if (key === "tagline" && base === getDict("uz").defaults.tagline) return t.defaults.tagline;
      if (key === "deliveryNote" && base === getDict("uz").defaults.deliveryNote) return t.defaults.deliveryNote;
      return base;
    },
  };
}

/** Rang nomi istalgan tilda yozilgan bo'lsa ham, asosiy kalitni topish ("Чёрный" -> "Qora") */
let colorKeys: Map<string, string> | null = null;
function colorKey(name: string): string {
  if (!colorKeys) {
    colorKeys = new Map();
    for (const l of ["uz", "kaa", "ru", "en"] as Lang[])
      for (const [k, v] of Object.entries(getDict(l).colors)) colorKeys.set(v.toLowerCase(), k);
  }
  return colorKeys.get(name.trim().toLowerCase()) ?? name;
}

const cache = new Map<Lang, T>();

export function getT(lang: Lang = currentLang()): T {
  let v = cache.get(lang);
  if (!v) {
    v = makeT(lang);
    cache.set(lang, v);
  }
  return v;
}

/** Komponentlarda: const { t, money } = useT(); */
export function useT(): T {
  const lang = useLang((s) => s.lang);
  return useMemo(() => getT(lang), [lang]);
}

/**
 * Shablonli matn: "{b}qalin{/b} va {n}" — {b}...{/b} qalin, {kalit} o'rniga qiymat qo'yiladi.
 */
export function Rich({ text, values = {} }: { text: string; values?: Record<string, ReactNode> }) {
  const parts = text.split(/(\{\/?b\}|\{\w+\})/g);
  let bold = false;
  const out: ReactNode[] = [];
  parts.forEach((p, i) => {
    if (p === "{b}") {
      bold = true;
      return;
    }
    if (p === "{/b}") {
      bold = false;
      return;
    }
    if (!p) return;
    const m = p.match(/^\{(\w+)\}$/);
    const node = m && m[1] in values ? values[m[1]] : p;
    out.push(bold ? createElement("b", { key: i }, node) : createElement(Fragment, { key: i }, node));
  });
  return createElement(Fragment, null, ...out);
}
