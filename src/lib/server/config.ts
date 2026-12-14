import "server-only";
import { DEFAULT_SETTINGS } from "@/lib/shared";
import type { Settings } from "@/lib/types";
import { q, q1 } from "./db";
import { decrypt, encrypt } from "./crypto";
import { env } from "./env";

type Cached<T> = { value: T; at: number };
const TTL = 20_000;

const cache: {
  settings?: Cached<Settings>;
  bot?: Cached<BotConfig | null>;
} = {};

export type BotConfig = {
  tokenEnc: string;
  id: number;
  username: string;
  name: string;
  hasMainWebApp: boolean;
  webhookUrl?: string;
  configuredAt: string;
  ownerClaimCode?: string | null;
  /** configureBot() qaysi versiyada ishlagan (yangi versiyada bot o'zini qayta sozlaydi) */
  setupVersion?: number;
};

async function getConfig<T>(key: string): Promise<T | null> {
  const row = await q1<{ value: T }>("SELECT value FROM app_config WHERE key = $1", [key]);
  return row?.value ?? null;
}

async function setConfig(key: string, value: unknown): Promise<void> {
  await q(
    `INSERT INTO app_config (key, value, updated_at) VALUES ($1, $2::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [key, JSON.stringify(value)],
  );
}

// ---------- Do'kon sozlamalari ----------

export async function getSettings(fresh = false): Promise<Settings> {
  const c = cache.settings;
  if (!fresh && c && Date.now() - c.at < TTL) return c.value;
  const stored = (await getConfig<Partial<Settings>>("settings")) ?? {};
  const value = { ...DEFAULT_SETTINGS, ...stored };
  cache.settings = { value, at: Date.now() };
  return value;
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const current = await getSettings(true);
  const next = { ...current, ...patch };
  await setConfig("settings", next);
  cache.settings = { value: next, at: Date.now() };
  await bumpCatalogVersion();
  return next;
}

// ---------- Bot sozlamalari ----------

export async function getBotConfig(fresh = false): Promise<BotConfig | null> {
  const c = cache.bot;
  if (!fresh && c && Date.now() - c.at < TTL) return c.value;
  const value = await getConfig<BotConfig>("bot");
  cache.bot = { value, at: Date.now() };
  return value;
}

export async function saveBotConfig(cfg: BotConfig): Promise<void> {
  await setConfig("bot", cfg);
  cache.bot = { value: cfg, at: Date.now() };
  tokenCache = null;
  await bumpCatalogVersion();
}

export async function patchBotConfig(patch: Partial<BotConfig>): Promise<BotConfig | null> {
  const cfg = await getBotConfig(true);
  if (!cfg) return null;
  const next = { ...cfg, ...patch };
  await saveBotConfig(next);
  return next;
}

let tokenCache: { token: string; at: number } | null = null;

/** Bot tokeni: avval TELEGRAM_BOT_TOKEN env, bo'lmasa bazadagi shifrlangan qiymat */
export async function getBotToken(): Promise<string | null> {
  if (env.TELEGRAM_BOT_TOKEN) return env.TELEGRAM_BOT_TOKEN;
  if (tokenCache && Date.now() - tokenCache.at < 60_000) return tokenCache.token;
  const cfg = await getBotConfig();
  if (!cfg?.tokenEnc) return null;
  const token = decrypt(cfg.tokenEnc);
  if (!token) {
    console.error("[config] bot tokenini ochib boʻlmadi (APP_SECRET oʻzgarganmi?)");
    return null;
  }
  tokenCache = { token, at: Date.now() };
  return token;
}

export function encryptToken(token: string) {
  return encrypt(token);
}

// ---------- Katalog versiyasi (kesh yangilash uchun) ----------

export async function getCatalogVersion(): Promise<string> {
  const row = await q1<{ value: string }>("SELECT value FROM app_meta WHERE key = 'catalog_version'");
  return row?.value ?? "0";
}

export async function bumpCatalogVersion(): Promise<void> {
  const v = Date.now().toString(36);
  await q(
    `INSERT INTO app_meta (key, value) VALUES ('catalog_version', $1)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [v],
  );
  try {
    const { invalidateByTag } = await import("@vercel/functions");
    if (process.env.VERCEL) await invalidateByTag("catalog");
  } catch {
    // CDN keshini tozalab bo'lmasa — qisqa muddatdan so'ng o'zi yangilanadi
  }
}
