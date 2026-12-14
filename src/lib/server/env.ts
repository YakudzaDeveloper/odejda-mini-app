import "server-only";

export const env = {
  get DATABASE_URL() {
    return process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
  },
  get APP_SECRET() {
    const s = process.env.APP_SECRET || "";
    if (!s && process.env.NODE_ENV === "production" && process.env.VERCEL) {
      console.error("[env] APP_SECRET o'rnatilmagan!");
    }
    return s || "dev-only-insecure-secret-change-me";
  },
  get SETUP_CODE() {
    return process.env.SETUP_CODE || "";
  },
  get CRON_SECRET() {
    return process.env.CRON_SECRET || "";
  },
  get TELEGRAM_BOT_TOKEN() {
    return process.env.TELEGRAM_BOT_TOKEN || "";
  },
  get TELEGRAM_API_URL() {
    return (process.env.TELEGRAM_API_URL || "https://api.telegram.org").replace(/\/$/, "");
  },
  get BLOB_READ_WRITE_TOKEN() {
    return process.env.BLOB_READ_WRITE_TOKEN || "";
  },
  /** Qo'shimcha egalar (vergul bilan ajratilgan Telegram ID'lar) — ixtiyoriy */
  get OWNER_IDS(): number[] {
    return (process.env.OWNER_IDS || "")
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isSafeInteger(n) && n > 0);
  },
};

/** Ilovaning doimiy (production) manzili, masalan https://odejda-mini-app.vercel.app */
export function appUrl(req?: Request): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (prod && process.env.VERCEL_ENV === "production") return `https://${prod}`;
  if (req) {
    const u = new URL(req.url);
    const proto = req.headers.get("x-forwarded-proto") || u.protocol.replace(":", "");
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || u.host;
    return `${proto}://${host}`;
  }
  if (prod) return `https://${prod}`;
  return "http://localhost:3000";
}
