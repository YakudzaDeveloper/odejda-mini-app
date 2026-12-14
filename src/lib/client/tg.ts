"use client";

// Telegram Mini App SDK (window.Telegram.WebApp) bilan ishlash uchun yordamchilar.
// Telegram'dan tashqarida (oddiy brauzerda) ham xatosiz ishlaydi.

type BottomButton = {
  setParams(p: Record<string, unknown>): BottomButton;
  show(): void;
  hide(): void;
  enable(): void;
  disable(): void;
  showProgress(leaveActive?: boolean): void;
  hideProgress(): void;
  onClick(cb: () => void): void;
  offClick(cb: () => void): void;
  isVisible: boolean;
};

export type TelegramWebApp = {
  initData: string;
  initDataUnsafe: {
    user?: {
      id: number;
      first_name: string;
      last_name?: string;
      username?: string;
      photo_url?: string;
      language_code?: string;
      allows_write_to_pm?: boolean;
    };
    start_param?: string;
  };
  version: string;
  platform: string;
  colorScheme: "light" | "dark";
  themeParams: Record<string, string | undefined>;
  isExpanded: boolean;
  viewportHeight: number;
  viewportStableHeight: number;
  isVersionAtLeast(v: string): boolean;
  ready(): void;
  expand(): void;
  close(): void;
  disableVerticalSwipes?: () => void;
  enableClosingConfirmation?: () => void;
  disableClosingConfirmation?: () => void;
  setHeaderColor(c: string): void;
  setBackgroundColor(c: string): void;
  setBottomBarColor?: (c: string) => void;
  onEvent(e: string, cb: (...args: unknown[]) => void): void;
  offEvent(e: string, cb: (...args: unknown[]) => void): void;
  MainButton: BottomButton;
  SecondaryButton?: BottomButton;
  BackButton: { show(): void; hide(): void; onClick(cb: () => void): void; offClick(cb: () => void): void };
  HapticFeedback: {
    impactOccurred(s: "light" | "medium" | "heavy" | "rigid" | "soft"): void;
    notificationOccurred(t: "error" | "success" | "warning"): void;
    selectionChanged(): void;
  };
  CloudStorage: {
    setItem(k: string, v: string, cb?: (err: unknown, ok?: boolean) => void): void;
    getItem(k: string, cb: (err: unknown, v?: string) => void): void;
  };
  LocationManager?: {
    isInited: boolean;
    isLocationAvailable: boolean;
    isAccessRequested: boolean;
    isAccessGranted: boolean;
    init(cb?: () => void): void;
    getLocation(cb: (data: { latitude: number; longitude: number } | null) => void): void;
    openSettings(): void;
  };
  showPopup(
    p: { title?: string; message: string; buttons?: { id?: string; type?: string; text?: string }[] },
    cb?: (id: string) => void,
  ): void;
  showAlert(message: string, cb?: () => void): void;
  showConfirm(message: string, cb?: (ok: boolean) => void): void;
  openLink(url: string, opts?: { try_instant_view?: boolean }): void;
  openTelegramLink(url: string): void;
  requestContact?: (cb?: (ok: boolean, res?: { responseUnsafe?: { contact?: { phone_number?: string } } }) => void) => void;
  requestWriteAccess?: (cb?: (ok: boolean) => void) => void;
};

declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp };
  }
}

export function tg(): TelegramWebApp | null {
  if (typeof window === "undefined") return null;
  return window.Telegram?.WebApp ?? null;
}

/** Ilova haqiqatan Telegram ichida ochilganmi */
export function inTelegram(): boolean {
  const w = tg();
  return !!w && !!w.initData && w.platform !== "unknown";
}

export function versionAtLeast(v: string): boolean {
  const w = tg();
  try {
    return !!w && w.isVersionAtLeast(v);
  } catch {
    return false;
  }
}

let sdkPromise: Promise<void> | null = null;

/** Telegram SDK skripti yuklanishini kutish (ko'pi bilan 4 soniya) */
export function waitForTelegramSdk(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.Telegram?.WebApp) return Promise.resolve();
  if (!sdkPromise) {
    sdkPromise = new Promise<void>((resolve) => {
      const done = () => resolve();
      const timer = setTimeout(done, 4000);
      const finish = () => {
        clearTimeout(timer);
        resolve();
      };
      let script = document.getElementById("tg-sdk") as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement("script");
        script.id = "tg-sdk";
        script.src = "/telegram-web-app.js";
        document.head.appendChild(script);
      }
      script.addEventListener("load", finish, { once: true });
      script.addEventListener("error", finish, { once: true });
      const poll = setInterval(() => {
        if (window.Telegram?.WebApp) {
          clearInterval(poll);
          finish();
        }
      }, 50);
      setTimeout(() => clearInterval(poll), 4100);
    });
  }
  return sdkPromise;
}

export function getInitData(): string {
  return tg()?.initData ?? "";
}

export const haptic = {
  light: () => safe(() => tg()?.HapticFeedback.impactOccurred("light")),
  medium: () => safe(() => tg()?.HapticFeedback.impactOccurred("medium")),
  soft: () => safe(() => tg()?.HapticFeedback.impactOccurred("soft")),
  select: () => safe(() => tg()?.HapticFeedback.selectionChanged()),
  success: () => safe(() => tg()?.HapticFeedback.notificationOccurred("success")),
  error: () => safe(() => tg()?.HapticFeedback.notificationOccurred("error")),
  warning: () => safe(() => tg()?.HapticFeedback.notificationOccurred("warning")),
};

function safe(fn: () => void) {
  try {
    if (versionAtLeast("6.1")) fn();
  } catch {
    // e'tiborsiz
  }
}

export function confirmDialog(message: string): Promise<boolean> {
  const w = tg();
  if (w && inTelegram() && versionAtLeast("6.2")) {
    return new Promise((resolve) => w.showConfirm(message, (ok) => resolve(!!ok)));
  }
  return Promise.resolve(typeof window !== "undefined" ? window.confirm(message) : false);
}

export function alertDialog(message: string): Promise<void> {
  const w = tg();
  if (w && inTelegram() && versionAtLeast("6.2")) {
    return new Promise((resolve) => w.showAlert(message, () => resolve()));
  }
  if (typeof window !== "undefined") window.alert(message);
  return Promise.resolve();
}

export function openExternal(url: string) {
  if (/^(tel|mailto):/.test(url)) {
    window.location.href = url;
    return;
  }
  const w = tg();
  if (w && inTelegram()) {
    if (/^https?:\/\/t\.me\//.test(url)) w.openTelegramLink(url);
    else w.openLink(url);
  } else {
    window.open(url, "_blank", "noopener");
  }
}

export function openTelegramChat(username: string) {
  openExternal(`https://t.me/${username.replace(/^@/, "")}`);
}

export function shareLink(url: string, text: string) {
  const share = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
  const w = tg();
  if (w && inTelegram()) w.openTelegramLink(share);
  else if (typeof navigator !== "undefined" && navigator.share) navigator.share({ url, text }).catch(() => {});
  else window.open(share, "_blank", "noopener");
}

/** Telegram'dagi telefon raqamni so'rash (mijoz roziligi bilan) */
export function requestPhone(): Promise<string | null> {
  const w = tg();
  if (!w || !inTelegram() || !w.requestContact || !versionAtLeast("6.9")) return Promise.resolve(null);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (v: string | null) => {
      if (!settled) {
        settled = true;
        resolve(v);
      }
    };
    const onEvent = (...args: unknown[]) => {
      const e = args[0] as { status?: string; responseUnsafe?: { contact?: { phone_number?: string } } } | undefined;
      if (e?.status === "sent") finish(e.responseUnsafe?.contact?.phone_number ?? null);
      else if (e?.status === "cancelled") finish(null);
    };
    w.onEvent("contactRequested", onEvent);
    w.requestContact?.((ok, res) => {
      w.offEvent("contactRequested", onEvent);
      if (!ok) return finish(null);
      finish(res?.responseUnsafe?.contact?.phone_number ?? null);
    });
    setTimeout(() => finish(null), 60_000);
  });
}

export function requestWriteAccess(): Promise<boolean> {
  const w = tg();
  if (!w || !inTelegram() || !w.requestWriteAccess || !versionAtLeast("6.9")) return Promise.resolve(false);
  if (w.initDataUnsafe.user?.allows_write_to_pm) return Promise.resolve(true);
  return new Promise((resolve) => {
    try {
      w.requestWriteAccess?.((ok) => resolve(!!ok));
    } catch {
      resolve(false);
    }
  });
}

/** Joriy joylashuvni olish: Telegram LocationManager, bo'lmasa brauzer geolokatsiyasi */
export function getLocation(): Promise<{ lat: number; lng: number } | { error: string }> {
  const w = tg();
  const lm = w?.LocationManager;
  if (w && inTelegram() && lm && versionAtLeast("8.0")) {
    return new Promise((resolve) => {
      const go = () => {
        if (!lm.isLocationAvailable) return browserGeo().then(resolve);
        lm.getLocation((data) => {
          if (data) resolve({ lat: data.latitude, lng: data.longitude });
          else if (lm.isAccessRequested && !lm.isAccessGranted)
            resolve({ error: "Joylashuvga ruxsat berilmagan. Telegram sozlamalaridan ruxsat bering." });
          else resolve({ error: "Joylashuvni aniqlab boʻlmadi." });
        });
      };
      if (lm.isInited) go();
      else lm.init(go);
    });
  }
  return browserGeo();
}

function browserGeo(): Promise<{ lat: number; lng: number } | { error: string }> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      return resolve({ error: "Qurilmangiz joylashuvni aniqlashni qoʻllamaydi." });
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolve({ error: "Joylashuvni aniqlab boʻlmadi. Ruxsat berilganini tekshiring." }),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  });
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

// --------- Bulutli saqlash (savat va sevimlilar qurilmalar orasida sinxron) ---------

export function cloudGet(key: string): Promise<string | null> {
  const w = tg();
  if (!w || !inTelegram() || !versionAtLeast("6.9")) return Promise.resolve(null);
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), 2500);
    try {
      w.CloudStorage.getItem(key, (err, v) => {
        clearTimeout(t);
        resolve(err ? null : (v ?? null));
      });
    } catch {
      clearTimeout(t);
      resolve(null);
    }
  });
}

export function cloudSet(key: string, value: string) {
  const w = tg();
  if (!w || !inTelegram() || !versionAtLeast("6.9")) return;
  try {
    w.CloudStorage.setItem(key, value.slice(0, 4000));
  } catch {
    // e'tiborsiz
  }
}
