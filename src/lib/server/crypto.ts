import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "./env";

function key(purpose: string): Buffer {
  return createHash("sha256").update(`${env.APP_SECRET}:${purpose}`).digest();
}

/** AES-256-GCM bilan shifrlash (bot tokeni bazada shifrlangan holda saqlanadi) */
export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key("enc"), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, enc].map((b) => b.toString("base64url")).join(".");
}

export function decrypt(payload: string): string | null {
  try {
    const [iv, tag, enc] = payload.split(".").map((p) => Buffer.from(p, "base64url"));
    const decipher = createDecipheriv("aes-256-gcm", key("enc"), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export function hmacHex(purpose: string, data: string): string {
  return createHmac("sha256", key(purpose)).update(data).digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

/** Telegram webhook uchun maxfiy kalit (faqat A-Z a-z 0-9 _ - belgilar) */
export function webhookSecret(): string {
  return createHmac("sha256", key("webhook")).update("telegram").digest("base64url").slice(0, 48);
}

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export function randomCode(len = 16): string {
  const bytes = randomBytes(len);
  let out = "";
  for (let i = 0; i < len; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

/** Yopiq fayllar (cheklar) uchun vaqtinchalik imzolangan havola */
export function signFileUrl(path: string, ttlSeconds = 3600): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sig = hmacHex("file", `${path}:${exp}`).slice(0, 32);
  const sep = path.includes("?") ? "&" : "?";
  return `${path}${sep}exp=${exp}&sig=${sig}`;
}

export function verifyFileSig(path: string, exp: string | null, sig: string | null): boolean {
  if (!exp || !sig) return false;
  const e = Number(exp);
  if (!Number.isFinite(e) || e < Date.now() / 1000) return false;
  return safeEqual(hmacHex("file", `${path}:${e}`).slice(0, 32), sig);
}
