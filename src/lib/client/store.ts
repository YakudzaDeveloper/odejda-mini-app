"use client";

import { create } from "zustand";
import type { Catalog, Category, Product, PromoCheck, SessionInfo, Variant } from "@/lib/types";
import { api } from "./api";
import { cloudGet, cloudSet, haptic, inTelegram } from "./tg";
import { currentLang, useLang } from "./lang";
import type { Lang } from "@/lib/i18n";

// ---------------- yordamchi: localStorage ----------------

function lsGet<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function lsSet(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // to'lgan bo'lishi mumkin
  }
}

// ---------------- Katalog ----------------

type CatalogState = {
  catalog: Catalog | null;
  status: "idle" | "loading" | "ready" | "error";
  error: string | null;
  dirty: boolean;
  load: (opts?: { fresh?: boolean }) => Promise<void>;
  markDirty: () => void;
};

const CATALOG_KEY = "odejda:catalog:v1";

export const useCatalog = create<CatalogState>((set, get) => ({
  catalog: typeof window !== "undefined" ? lsGet<Catalog | null>(CATALOG_KEY, null) : null,
  status: "idle",
  error: null,
  dirty: false,
  markDirty: () => set({ dirty: true }),
  load: async (opts) => {
    if (get().status === "loading") return;
    set({ status: "loading", error: null });
    try {
      const fresh = opts?.fresh || get().dirty;
      const catalog = await api<Catalog>(`/api/catalog${fresh ? `?t=${Date.now()}` : ""}`);
      set({ catalog, status: "ready", dirty: false });
      lsSet(CATALOG_KEY, catalog);
    } catch (err) {
      set({ status: get().catalog ? "ready" : "error", error: err instanceof Error ? err.message : String(err) });
    }
  },
}));

// ---------------- Sessiya (foydalanuvchi va admin roli) ----------------

type SessionState = {
  session: SessionInfo | null;
  status: "idle" | "loading" | "ready" | "error" | "none";
  load: () => Promise<void>;
};

export const useSession = create<SessionState>((set) => ({
  session: null,
  status: "idle",
  load: async () => {
    set({ status: "loading" });
    try {
      // Til faqat foydalanuvchi o'zi tanlagan bo'lsa yuboriladi; aks holda serverda saqlangani olinadi
      const { chosen } = useLang.getState();
      const session = await api<SessionInfo>("/api/session", {
        method: "POST",
        body: chosen ? { lang: currentLang() } : {},
      });
      if (!useLang.getState().chosen && session.lang) useLang.getState().set(session.lang, true);
      set({ session, status: "ready" });
    } catch {
      set({ status: "error" });
    }
  },
}));

export function useIsAdmin(): boolean {
  return useSession((s) => !!s.session?.role);
}

// ---------------- Ko'rinadigan katalog (namuna mahsulotlar faqat adminlarga) ----------------

export type CatalogView = {
  catalog: Catalog | null;
  products: Product[];
  categories: Category[];
  productById: Map<number, Product>;
  variantById: Map<number, { product: Product; variant: Variant }>;
  categoryById: Map<number, Category>;
};

let viewMemo: { key: unknown; admin: boolean; view: CatalogView } | null = null;

export function useCatalogView(): CatalogView {
  const catalog = useCatalog((s) => s.catalog);
  const admin = useIsAdmin();
  if (viewMemo && viewMemo.key === catalog && viewMemo.admin === admin) return viewMemo.view;
  const products = (catalog?.products ?? []).filter((p) => admin || !p.isDemo);
  const usedCats = new Set(products.map((p) => p.categoryId));
  const categories = (catalog?.categories ?? []).filter((c) => (admin || !c.isDemo) && (usedCats.has(c.id) || admin));
  const productById = new Map(products.map((p) => [p.id, p]));
  const variantById = new Map<number, { product: Product; variant: Variant }>();
  for (const p of products) for (const v of p.variants) variantById.set(v.id, { product: p, variant: v });
  const view: CatalogView = {
    catalog,
    products,
    categories,
    productById,
    variantById,
    categoryById: new Map(categories.map((c) => [c.id, c])),
  };
  viewMemo = { key: catalog, admin, view };
  return view;
}

// ---------------- Savat ----------------

export type CartItem = { variantId: number; productId: number; qty: number; addedAt: number };

type CartState = {
  items: CartItem[];
  promo: PromoCheck | null;
  hydrated: boolean;
  add: (productId: number, variantId: number, qty?: number) => void;
  setQty: (variantId: number, qty: number) => void;
  remove: (variantId: number) => void;
  clear: () => void;
  setPromo: (p: PromoCheck | null) => void;
  hydrate: () => Promise<void>;
};

const CART_KEY = "odejda:cart:v1";

function persistCart(items: CartItem[]) {
  lsSet(CART_KEY, items);
  const compact = items.map((i) => [i.variantId, i.productId, i.qty]);
  cloudSet("cart", JSON.stringify(compact));
}

export const useCart = create<CartState>((set, get) => ({
  items: typeof window !== "undefined" ? lsGet<CartItem[]>(CART_KEY, []) : [],
  promo: null,
  hydrated: false,
  add: (productId, variantId, qty = 1) => {
    const items = [...get().items];
    const i = items.findIndex((x) => x.variantId === variantId);
    if (i >= 0) items[i] = { ...items[i], qty: Math.min(99, items[i].qty + qty) };
    else items.push({ variantId, productId, qty, addedAt: Date.now() });
    set({ items });
    persistCart(items);
    haptic.success();
  },
  setQty: (variantId, qty) => {
    const items = get()
      .items.map((x) => (x.variantId === variantId ? { ...x, qty: Math.max(0, Math.min(99, qty)) } : x))
      .filter((x) => x.qty > 0);
    set({ items });
    persistCart(items);
    haptic.select();
  },
  remove: (variantId) => {
    const items = get().items.filter((x) => x.variantId !== variantId);
    set({ items });
    persistCart(items);
    haptic.light();
  },
  clear: () => {
    set({ items: [], promo: null });
    persistCart([]);
  },
  setPromo: (promo) => set({ promo }),
  hydrate: async () => {
    if (get().hydrated) return;
    set({ hydrated: true });
    if (get().items.length) {
      persistCart(get().items);
      return;
    }
    const raw = await cloudGet("cart");
    if (!raw) return;
    try {
      const arr = JSON.parse(raw) as [number, number, number][];
      const items = arr
        .filter((a) => Array.isArray(a) && a.length === 3)
        .map(([variantId, productId, qty]) => ({ variantId, productId, qty, addedAt: Date.now() }));
      if (items.length && !get().items.length) {
        set({ items });
        lsSet(CART_KEY, items);
      }
    } catch {
      // e'tiborsiz
    }
  },
}));

// ---------------- Sevimlilar ----------------

type FavState = {
  ids: number[];
  hydrated: boolean;
  toggle: (id: number) => boolean;
  hydrate: () => Promise<void>;
};

const FAV_KEY = "odejda:fav:v1";

export const useFavorites = create<FavState>((set, get) => ({
  ids: typeof window !== "undefined" ? lsGet<number[]>(FAV_KEY, []) : [],
  hydrated: false,
  toggle: (id) => {
    const has = get().ids.includes(id);
    const ids = has ? get().ids.filter((x) => x !== id) : [id, ...get().ids].slice(0, 300);
    set({ ids });
    lsSet(FAV_KEY, ids);
    cloudSet("fav", JSON.stringify(ids));
    if (has) haptic.light();
    else haptic.success();
    return !has;
  },
  hydrate: async () => {
    if (get().hydrated) return;
    set({ hydrated: true });
    if (get().ids.length) {
      cloudSet("fav", JSON.stringify(get().ids));
      return;
    }
    const raw = await cloudGet("fav");
    if (!raw) return;
    try {
      const ids = (JSON.parse(raw) as unknown[]).filter((x): x is number => typeof x === "number");
      if (ids.length && !get().ids.length) {
        set({ ids });
        lsSet(FAV_KEY, ids);
      }
    } catch {
      // e'tiborsiz
    }
  },
}));

// ---------------- Toast xabarlar ----------------

export type Toast = {
  id: number;
  text: string;
  tone: "default" | "success" | "error";
  action?: { label: string; onClick: () => void };
};

type ToastState = {
  toasts: Toast[];
  show: (text: string, opts?: { tone?: Toast["tone"]; action?: Toast["action"]; duration?: number }) => void;
  dismiss: (id: number) => void;
};

let toastSeq = 1;

export const useToasts = create<ToastState>((set, get) => ({
  toasts: [],
  show: (text, opts) => {
    const id = toastSeq++;
    const rest = get().toasts.filter((t) => t.text !== text).slice(-1);
    set({ toasts: [...rest, { id, text, tone: opts?.tone ?? "default", action: opts?.action }] });
    setTimeout(() => get().dismiss(id), opts?.duration ?? 2600);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));

export const toast = {
  show: (text: string, opts?: Parameters<ToastState["show"]>[1]) => useToasts.getState().show(text, opts),
  success: (text: string, opts?: Omit<NonNullable<Parameters<ToastState["show"]>[1]>, "tone">) =>
    useToasts.getState().show(text, { ...opts, tone: "success" }),
  error: (text: string) => {
    haptic.error();
    useToasts.getState().show(text, { tone: "error", duration: 3800 });
  },
};

// ---------------- Til ----------------

/** Tilni almashtirish: ilova, qurilmalar (CloudStorage) va bot (server) bo'ylab */
export async function changeLanguage(lang: Lang) {
  useLang.getState().set(lang, true);
  haptic.select();
  if (inTelegram()) {
    try {
      await api("/api/session", { method: "POST", body: { lang } });
    } catch {
      // keyingi ochilishda qayta yuboriladi
    }
  }
}
