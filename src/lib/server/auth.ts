import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { type Lang, detectLang, isLang } from "@/lib/i18n";
import { getBotToken } from "./config";
import { q, q1 } from "./db";
import { env } from "./env";
import { errors } from "./errors";
import type { TgUser } from "./telegram";

const MAX_AGE_SECONDS = 7 * 24 * 3600;

export type AuthContext = {
  user: TgUser;
  startParam: string | null;
};

/** Telegram Mini App initData imzosini tekshirish (https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app) */
export function validateInitData(initData: string, botToken: string): AuthContext | null {
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");
  const pairs: string[] = [];
  for (const [k, v] of params.entries()) pairs.push(`${k}=${v}`);
  pairs.sort((a, b) => {
    const ka = a.slice(0, a.indexOf("="));
    const kb = b.slice(0, b.indexOf("="));
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  });
  const dataCheckString = pairs.join("\n");
  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  const calc = createHmac("sha256", secret).update(dataCheckString).digest("hex");
  const a = Buffer.from(calc, "hex");
  const b = Buffer.from(hash, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  const authDate = Number(params.get("auth_date") || 0);
  if (!authDate || Date.now() / 1000 - authDate > MAX_AGE_SECONDS) return null;

  const userRaw = params.get("user");
  if (!userRaw) return null;
  try {
    const user = JSON.parse(userRaw) as TgUser;
    if (!user?.id) return null;
    return { user, startParam: params.get("start_param") };
  } catch {
    return null;
  }
}

export async function getAuth(req: Request): Promise<AuthContext | null> {
  const header = req.headers.get("authorization") || "";
  const initData = header.startsWith("tma ") ? header.slice(4) : "";
  if (!initData) return null;
  const token = await getBotToken();
  if (!token) throw errors.botNotConfigured();
  return validateInitData(initData, token);
}

export async function requireUser(req: Request): Promise<AuthContext> {
  const auth = await getAuth(req);
  if (!auth) throw errors.unauthorized();
  return auth;
}

export type Role = "owner" | "admin";

export async function getRole(userId: number): Promise<Role | null> {
  if (env.OWNER_IDS.includes(userId)) return "owner";
  const row = await q1<{ role: Role }>("SELECT role FROM admins WHERE user_id = $1", [userId]);
  return row?.role ?? null;
}

export async function requireAdmin(req: Request): Promise<AuthContext & { role: Role }> {
  const auth = await requireUser(req);
  const role = await getRole(auth.user.id);
  if (!role) throw errors.forbidden();
  return { ...auth, role };
}

export async function requireOwner(req: Request): Promise<AuthContext & { role: Role }> {
  const ctx = await requireAdmin(req);
  if (ctx.role !== "owner") throw errors.forbidden();
  return ctx;
}

/** Barcha adminlarning Telegram ID'lari (xabar yuborish uchun) */
export async function adminChatIds(): Promise<number[]> {
  const rows = await q<{ user_id: number }>("SELECT user_id FROM admins ORDER BY created_at");
  const ids = new Set<number>([...env.OWNER_IDS, ...rows.map((r) => r.user_id)]);
  return [...ids];
}

export async function hasOwner(): Promise<boolean> {
  if (env.OWNER_IDS.length) return true;
  const row = await q1("SELECT 1 FROM admins WHERE role = 'owner' LIMIT 1");
  return !!row;
}

/** Foydalanuvchini bazaga yozish/yangilash */
export async function upsertUser(
  u: TgUser,
  opts: { botStarted?: boolean; allowsWrite?: boolean } = {},
): Promise<void> {
  await q(
    `INSERT INTO users (id, first_name, last_name, username, language_code, photo_url, is_premium, bot_started, allows_write, last_seen_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now())
     ON CONFLICT (id) DO UPDATE SET
       first_name = EXCLUDED.first_name,
       last_name = EXCLUDED.last_name,
       username = EXCLUDED.username,
       language_code = COALESCE(EXCLUDED.language_code, users.language_code),
       photo_url = COALESCE(EXCLUDED.photo_url, users.photo_url),
       is_premium = EXCLUDED.is_premium,
       bot_started = users.bot_started OR EXCLUDED.bot_started,
       allows_write = users.allows_write OR EXCLUDED.allows_write,
       is_blocked = CASE WHEN EXCLUDED.bot_started THEN false ELSE users.is_blocked END,
       last_seen_at = now()`,
    [
      u.id,
      u.first_name ?? "",
      u.last_name ?? null,
      u.username ?? null,
      u.language_code ?? null,
      u.photo_url ?? null,
      !!u.is_premium,
      !!opts.botStarted,
      !!(opts.allowsWrite ?? u.allows_write_to_pm),
    ],
  );
}

/** Foydalanuvchi tili: o'zi tanlagan (users.lang) yoki Telegram tilidan aniqlangan */
export async function userLang(userId: number, fallbackCode?: string | null): Promise<Lang> {
  const row = await q1<{ lang: string | null; language_code: string | null }>(
    "SELECT lang, language_code FROM users WHERE id = $1",
    [userId],
  );
  if (isLang(row?.lang)) return row.lang;
  return detectLang(row?.language_code ?? fallbackCode ?? null);
}

export async function usersLangs(ids: number[]): Promise<Map<number, Lang>> {
  const map = new Map<number, Lang>();
  if (!ids.length) return map;
  const rows = await q<{ id: number; lang: string | null; language_code: string | null }>(
    "SELECT id, lang, language_code FROM users WHERE id = ANY($1::bigint[])",
    [ids],
  );
  for (const r of rows) map.set(r.id, isLang(r.lang) ? r.lang : detectLang(r.language_code));
  for (const id of ids) if (!map.has(id)) map.set(id, detectLang(null));
  return map;
}

export async function setUserLang(userId: number, lang: Lang): Promise<boolean> {
  const row = await q1<{ prev: string | null }>(
    "UPDATE users SET lang = $2 WHERE id = $1 RETURNING (SELECT lang FROM users WHERE id = $1) AS prev",
    [userId, lang],
  );
  return row?.prev !== lang;
}
