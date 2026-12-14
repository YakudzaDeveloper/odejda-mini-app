"use client";

import { type ReactNode, use, useEffect, useRef, useState } from "react";
import { browser } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { useCart, useCatalog, useFavorites, useSession } from "@/lib/client/store";
import { applyTheme, savedAccent } from "@/lib/client/theme";
import { inTelegram, tg, versionAtLeast, waitForTelegramSdk } from "@/lib/client/tg";
import { Toaster } from "@/components/ui/Toaster";
import { LanguageSheet } from "@/components/shop/LanguageSheet";
import { initLang, useLang } from "@/lib/client/lang";

let bootPromise: Promise<void> | null = null;

function getBootPromise(): Promise<void> {
  if (!bootPromise) bootPromise = waitForTelegramSdk().then(boot);
  return bootPromise;
}

function boot() {
  initLang();
  applyTheme(useCatalog.getState().catalog?.settings.accent ?? savedAccent());
  const w = tg();
  if (w && inTelegram()) {
    try {
      w.expand();
      if (versionAtLeast("7.7")) w.disableVerticalSwipes?.();
      w.onEvent("themeChanged", () => applyTheme(useCatalog.getState().catalog?.settings.accent ?? savedAccent()));
    } catch {
      // e'tiborsiz
    }
    useSession.getState().load();
  } else {
    useSession.setState({ status: "none" });
  }
  useCatalog.getState().load();
  useCart.getState().hydrate();
  useFavorites.getState().hydrate();
}

// ---------------- Navigatsiya (Telegram BackButton) ----------------

const ROOTS = new Set(["/", "/catalog", "/cart", "/favorites", "/profile", "/setup"]);

export function parentOf(path: string): string {
  if (path.startsWith("/product/")) return "/";
  if (path === "/checkout") return "/cart";
  if (path.startsWith("/orders/")) return "/orders";
  if (path === "/orders" || path === "/info") return "/profile";
  if (path === "/admin") return "/profile";
  if (path.startsWith("/admin/orders/")) return "/admin/orders";
  if (path.startsWith("/admin/products/")) return "/admin/products";
  if (["/admin/orders", "/admin/products", "/admin/more"].includes(path)) return "/admin";
  if (path.startsWith("/admin/")) return "/admin/more";
  return "/";
}

const nav = { depth: 0, popped: false, replacing: false, first: true };

export function markReplace() {
  nav.replacing = true;
}

let backHandler: (() => void) | null = null;
export function goBack() {
  backHandler?.();
}

function NavController() {
  const pathname = usePathname();
  const router = useRouter();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;

  useEffect(() => {
    const onPop = () => {
      nav.popped = true;
    };
    window.addEventListener("popstate", onPop);
    backHandler = () => {
      if (nav.depth > 0) router.back();
      else {
        nav.replacing = true;
        router.replace(parentOf(pathRef.current));
      }
    };
    const w = tg();
    const onBack = () => backHandler?.();
    if (w && inTelegram()) w.BackButton.onClick(onBack);
    return () => {
      window.removeEventListener("popstate", onPop);
      if (w && inTelegram()) w.BackButton.offClick(onBack);
    };
  }, [router]);

  useEffect(() => {
    if (nav.first) nav.first = false;
    else if (nav.popped) nav.depth = Math.max(0, nav.depth - 1);
    else if (!nav.replacing) nav.depth += 1;
    nav.popped = false;
    nav.replacing = false;
    const w = tg();
    if (w && inTelegram()) {
      if (ROOTS.has(pathname)) w.BackButton.hide();
      else w.BackButton.show();
    }
  }, [pathname]);

  return null;
}

function StartParam() {
  const router = useRouter();
  useEffect(() => {
    const p = tg()?.initDataUnsafe.start_param;
    if (!p) return;
    let target: string | null = null;
    if (/^p_\d+$/.test(p)) target = `/product/${p.slice(2)}`;
    else if (/^o_\d+$/.test(p)) target = `/orders/${p.slice(2)}`;
    else if (/^c_\d+$/.test(p)) target = `/catalog?cat=${p.slice(2)}`;
    else if (p === "admin") target = "/admin";
    else if (p === "orders") target = "/orders";
    if (target && window.location.pathname === "/") {
      nav.replacing = true;
      router.replace(target);
    }
  }, [router]);
  return null;
}

/** Birinchi ochilishda til tanlash oynasi (tanlov serverda saqlangan bo'lsa — chiqmaydi) */
function LanguageGate() {
  const chosen = useLang((s) => s.chosen);
  const sessionStatus = useSession((s) => s.status);
  const pathname = usePathname();
  // Sessiya yuklanguncha kutamiz: til boshqa qurilmada tanlangan bo'lsa, oyna chiqmaydi
  const waiting = sessionStatus === "idle" || sessionStatus === "loading";
  const eligible = !chosen && pathname !== "/setup" && !waiting;
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!eligible) return;
    const id = setTimeout(() => setShown(true), 300);
    return () => clearTimeout(id);
  }, [eligible]);
  return <LanguageSheet open={eligible && shown} first onClose={() => setShown(false)} />;
}

function useRevalidateOnFocus() {
  useEffect(() => {
    let last = Date.now();
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - last < 45_000) return;
      last = Date.now();
      useCatalog.getState().load();
    };
    document.addEventListener("visibilitychange", refresh);
    const w = tg();
    w?.onEvent("activated", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      w?.offEvent("activated", refresh);
    };
  }, []);
}

/** Butun ilovaning ildizi: faqat brauzerda render qilinadi (Telegram SDK kerak) */
export function AppRoot({ children }: { children: ReactNode }) {
  use(browser("Telegram Mini App faqat brauzerda ishlaydi"));
  use(getBootPromise());

  const accent = useCatalog((s) => s.catalog?.settings.accent);
  useEffect(() => {
    if (accent) applyTheme(accent);
  }, [accent]);

  useEffect(() => {
    const w = tg();
    if (w && inTelegram()) {
      try {
        w.ready();
      } catch {
        // e'tiborsiz
      }
    }
  }, []);

  useRevalidateOnFocus();

  return (
    <>
      {children}
      <NavController />
      <StartParam />
      <LanguageGate />
      <Toaster />
    </>
  );
}
